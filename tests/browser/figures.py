# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow==13.0.0", "playwright==1.66.1"]
# ///
"""Checks the shared figure components in real browsers, including when zoomed.

Run with `npm run test:figures`. It starts a dev server, then checks
/dev/visualization, two posts without figures and every post in posts.json in
Chrome and WebKit at desktop, phone and zoomed sizes. WebKit is the browser that once moved KaTeX labels away
from their axes under zoom, so a run without it proves little. The posts that
need no special handling here are in articles.py.

  --browser chrome     run one browser
  --page showcase      run one page, by the name of its function
  --url URL            use a server that is already running
  --shots DIR          also save a screenshot of every figure and failed check

README.md, beside this file, covers local setup and how to add a post.
"""

import argparse
import io
import json
import os
import subprocess
import sys
import time
import traceback
import urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageChops
from playwright.sync_api import Error, Page, TimeoutError, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PORT = 5312
# Every post with interactive figures: the function that checks it, and how many
# numbered figures it has. tests/browser-coverage.test.mjs compares this with
# src/registry/prose.tsx.
POSTS = json.loads((ROOT / "tests/browser/posts.json").read_text())

# name: (viewport width, touch, theme, layout width when fitted, CSS zoom, reduced motion)
MODES = {
    "desktop": (1280, False, "light", None, 1, "no-preference"),
    "phone": (390, True, "dark", None, 1, "reduce"),
    "small-phone": (320, True, "light", None, 1, "no-preference"),
    # A desktop page shrunk to fit a phone, as in an embedded preview.
    "fitted": (360, False, "dark", 1120, 360 / 1120, "no-preference"),
    "zoom-150": (1280, False, "dark", None, 1.5, "reduce"),
    "zoom-200": (1280, False, "light", None, 2, "no-preference"),
}

# Compares each label with the SVG it annotates, in rendered pixels.
LABELS = """(root) => {
  const bad = [];
  let count = 0;
  for (const label of document.querySelectorAll(`${root} .plot-label:not([data-plot-tooltip])`)) {
    let around = label.parentElement;
    while (!around.querySelector('svg[role=img]')) around = around.parentElement;
    const drawing = around.querySelector('svg[role=img]');
    const svg = drawing.getBoundingClientRect();
    const box = label.getBoundingClientRect();
    const size = parseFloat(getComputedStyle(label).fontSize);
    const scale = svg.height / drawing.viewBox.baseVal.height;
    const anchor = { '0%': 0, '-50%': 0.5, '-100%': 1 }[label.style.transform.match(/translate\\((-?\\d+%)/)[1]];
    const wantX = svg.left + svg.width * parseFloat(label.style.left) / 100;
    const wantY = svg.top + svg.height * parseFloat(label.style.top) / 100;
    const text = [...label.querySelectorAll('.katex-html')].map((el) => el.textContent).join(' ');
    count++;
    const off = [box.left + box.width * anchor - wantX, box.top + box.height / 2 - wantY];
    if (Math.max(...off.map(Math.abs)) > 1) bad.push(`${text}: ${off.map((v) => v.toFixed(1))} px from its mark`);
    if (box.left < svg.left - 1 || box.right > svg.right + 1 || box.top < svg.top - 1 || box.bottom > svg.bottom + 1)
      bad.push(`${text}: outside the plot`);
    if (size < 12) bad.push(`${text}: ${size}px`);
    for (const katex of label.querySelectorAll('.katex')) {
      if (Math.abs(parseFloat(getComputedStyle(katex).fontSize) - size) > 0.1) bad.push(`${text}: KaTeX isn't the label's size`);
      // The glyphs, not only their box, must follow the zoom.
      const glyphs = katex.querySelector('.katex-html').getBoundingClientRect().height / scale;
      if (glyphs < size * 0.5 || glyphs > size * 4) bad.push(`${text}: ${glyphs.toFixed(1)}px tall at size ${size}`);
    }
    if (getComputedStyle(label).pointerEvents !== 'none') bad.push(`${text}: blocks the pointer`);
  }
  for (const figure of document.querySelectorAll(`${root}:is(figure), ${root} figure`))
    if (figure.innerText.includes('$')) bad.push(`${figure.id} shows a dollar sign`);
  return [count, bad];
}"""

CONTROLS = """(root) => [...document.querySelectorAll(`${root} :is(button, input:not(.sr-only), summary)`)]
  .filter((el) => el.offsetHeight && el.offsetHeight < 44)
  // A checkbox takes presses on its whole label.
  .filter((el) => !(el.type === 'checkbox' && el.closest('label')?.offsetHeight >= 44))
  .map((el) => `${el.ariaLabel ?? el.textContent}: ${el.offsetHeight}px tall`)"""


# Whether the fonts have loaded and no label has moved for three looks in a row.
# document.fonts.ready isn't enough: it can resolve before the first equation
# asks for its font, and the labels are then measured in another one.
STEADY = """() => {
  const now = JSON.stringify([...document.querySelectorAll('.plot-label, svg text')].map((el) => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return [x + scrollX, y + scrollY, width, height];
  }));
  const still = document.fonts.status === 'loaded' && now === window.lastLabels;
  window.lastLabels = now;
  window.stillFor = still ? (window.stillFor ?? 0) + 1 : 0;
  return window.stillFor >= 3;
}"""

# Pauses every drawing that turns, as steady() and painted() need the labels
# still. It isn't a press, so used() doesn't count it. Returns their figures.
HOLD = """() => [...document.querySelectorAll('figure[id^=figure-] button')]
  .filter((el) => el.textContent.trim() === 'Pause rotation')
  .map((el) => { el.click(); return +el.closest('figure').id.slice(7) })"""

# Notes how each figure is used, for used() below.
RECORD = """(() => {
  window.figureUse = {};
  const note = (kind) => (event) => {
    const figure = event.target.closest?.('figure[id^=figure-]')?.id;
    if (figure) (window.figureUse[figure] ??= []).push(kind(event));
  };
  addEventListener('pointerdown', note((event) => event.pointerType), true);
  addEventListener('keydown', note(() => 'keyboard'), true);
  addEventListener('input', note(() => 'input'), true);
})()"""

# Every figure, whether it has controls, and how it has been used.
USED = """() => [...document.querySelectorAll('figure[id^=figure-]')]
  .map((figure) => [+figure.id.slice(7), !!figure.querySelector('button, input'), window.figureUse[figure.id] ?? []])"""


# Wide maths and code. They are found by what they are, not by the class that
# makes them scroll, so that losing the component fails instead of finding none.
BLOCKS = "main :is(pre, .katex-display)"

# Every block that hides something, as [its place in BLOCKS, its tag].
WIDE = """(blocks) => [...document.querySelectorAll(blocks)]
  .map((el, i) => [i, el.localName, el.checkVisibility() && el.scrollWidth > el.clientWidth + 1])
  .filter(([, , wide]) => wide).map(([i, tag]) => [i, tag])"""

# What is wrong with any block, or with the equations in a figure's workings.
# One that hides something can be reached, and one that fits isn't a tab stop.
SIDEWAYS = """(blocks) => [...document.querySelectorAll(`${blocks}, .sideways-scroll`)]
  .filter((el) => el.checkVisibility())
  .map((el, i) => {
    const wide = el.scrollWidth > el.clientWidth + 1;
    const about = `${i} ${el.localName} ${el.textContent.trim().slice(0, 20)}`;
    if (el.closest('[role=tabpanel]')?.tabIndex >= 0) return `${about}: its tab panel is a second tab stop`;
    if (!wide) return el.tabIndex >= 0 || el.dataset.more ? `${about}: a tab stop that fits` : null;
    if (el.tabIndex !== 0) return `${about}: hides ${el.scrollWidth - el.clientWidth}px from the keyboard`;
    if (!el.role || !/\\S, scrolls sideways$/.test(el.ariaLabel ?? '')) return `${about}: no spoken name`;
    const style = getComputedStyle(el);
    if (!el.dataset.more || style.backgroundImage === 'none') return `${about}: no cue at its edge`;
    // The cue keeps to the padding, as paint behind the text lowers its contrast.
    const tall = Math.max(...style.backgroundSize.split(',').map((size) => parseFloat(size.trim().split(' ')[1])));
    if (!(tall <= parseFloat(style.paddingBottom))) return `${about}: its cue is behind the text`;
    const before = document.activeElement;
    el.focus({ preventScroll: true });
    const focused = document.activeElement === el;
    before === document.body ? el.blur() : before.focus({ preventScroll: true });
    return focused ? null : `${about}: can't take the focus`;
  }).filter(Boolean)"""


class Checks:
    # The one a run is on, so that a crash can still report what it found.
    current: "Checks | None" = None

    def __init__(self, name: str, shots: str | None = None):
        self.name, self.shots, self.page = name, shots, None
        self.failed, self.passed, self.pictures = [], 0, 0
        # The path the browser ended up on, and whether an error needs a picture.
        self.opened, self.unseen = None, False
        # The figures that turned by themselves when the page opened.
        self.turning = []
        Checks.current = self

    def __call__(self, ok: object, what: str):
        self.look()
        if ok:
            self.passed += 1
        else:
            self.failed.append(f"{self.name}: {what}")
            self.picture()

    def threw(self, what: str):
        """An error on the page. Playwright can't take a picture during an event,
        so the next check takes it, or finish() if there is none."""
        self.failed.append(f"{self.name}: {what}")
        self.unseen = True

    def look(self):
        if self.unseen:
            self.unseen = False
            self.picture()

    def finish(self):
        """Call this before closing a page, to hear and see its last errors."""
        try:
            settle(self.page)
        except (AttributeError, Error):
            return  # It never opened, or is gone.
        self.look()

    def picture(self):
        """The screen as a check failed. The first few say enough."""
        if not (self.shots and self.page) or self.pictures == 3:
            return
        file = f"FAILED-{self.name.replace(' ', '-').replace('/', '-')}-{self.pictures + 1}.png"
        try:
            self.page.screenshot(path=str(Path(self.shots) / file), timeout=5000)
            self.pictures += 1
        except Error:
            pass  # The page is closed or stuck, and the failure is already noted.


def used(page: Page, check: Checks, touch: bool, figures: int):
    """Every figure must have been operated, not only looked at."""
    use = page.evaluate(USED)
    # articles.py numbers the diagrams between paragraphs from 101.
    numbered = [n for n, *_ in use if n < 100]
    check(len(numbered) == figures, f"found figures {numbered}, but posts.json says {figures}")
    idle = [n for n, controls, kinds in use if controls and not kinds]
    check(not idle, f"nothing here operates figures {idle}")
    kinds = {kind for *_, each in use for kind in each}
    check("keyboard" in kinds, "no figure was used from the keyboard")
    pointer = "touch" if touch else "mouse"
    check(pointer in kinds, f"no figure was used by {pointer}")


def drawing(page: Page, figure: int, part: str = ""):
    """The figure's plot as a rendered box, scrolled into view.

    `part` selects one plot in a figure with several.
    """
    svg = page.locator(f"#figure-{figure} {part} svg[role=img]").first
    # Browsers disagree on scrollIntoView units under CSS zoom, so measure.
    svg.evaluate(
        "el => { const { top, height } = el.getBoundingClientRect();"
        "scrollBy(0, top - Math.max(0, Math.min(innerHeight / 4, (innerHeight - height) / 2))) }"
    )
    page.wait_for_timeout(60)
    return svg.evaluate(
        "el => { const r = el.getBoundingClientRect(), v = el.viewBox.baseVal;"
        "return { x: r.x, y: r.y, w: r.width, h: r.height, vw: v.width, vh: v.height } }"
    )


def painted(page: Page, figure: int, part: str = ""):
    """Labels whose pixels aren't where their box is.

    Under zoom, WebKit can report the right box for a label and paint it
    somewhere else, so measuring alone misses the bug this file exists for.
    """
    selector = f"#figure-{figure} {part} .plot-label:not([data-plot-tooltip])"
    box = drawing(page, figure, part)
    style = page.add_style_tag(
        content=f"#figure-{figure} svg[role=img] {{ visibility: hidden }}"
        f"{selector} {{ opacity: 1 !important }}"
        f"{selector}, {selector} * {{ visibility: visible; color: #f0f !important }}"
        # A tooltip has its own background and may cover a label.
        f"#figure-{figure} [data-plot-tooltip] {{ visibility: hidden }}"
    )
    page.wait_for_timeout(60)
    labels = page.locator(selector).evaluate_all(
        "els => els.map((el) => { const r = el.getBoundingClientRect();"
        "return [el.textContent.slice(0, 12), r.left, r.top, r.right, r.bottom] })"
    )
    clip = {"x": box["x"], "y": box["y"], "width": box["w"], "height": box["h"]}
    shot = Image.open(io.BytesIO(page.screenshot(clip=clip))).convert("RGB")
    style.evaluate("el => el.remove()")
    red, green, blue = shot.split()
    more = lambda channel: ImageChops.subtract(channel, green).point(lambda v: 255 * (v > 40))
    marks = ImageChops.darker(more(red), more(blue))
    scale = shot.width / box["w"]
    bad, areas = [], []
    for text, left, top, right, bottom in labels:
        area = [
            (left - box["x"] - 2) * scale,
            (top - box["y"] - 2) * scale,
            (right - box["x"] + 2) * scale,
            (bottom - box["y"] + 2) * scale,
        ]
        area = [max(0, round(v)) for v in area]
        if not marks.crop(area).getbbox():
            bad.append(f"{text}: not painted at its place")
        areas.append(area)
    # Neighbours can overlap, so only now blank them and look for strays.
    for area in areas:
        marks.paste(0, area)
    if marks.getbbox():
        bad.append(f"label pixels away from any label, near {marks.getbbox()}")
    return bad


def at(box, frame_x, frame_y):
    return (
        box["x"] + box["w"] * frame_x / box["vw"],
        box["y"] + box["h"] * frame_y / box["vh"],
    )


def settle(page):
    """Wait until the page has handled its input and drawn the result.

    Chrome reports a finger as sent before the page has seen it, and passes
    moves on once a frame, so on a busy machine a value read straight away can
    be the old one. `page` can also be a locator.
    """
    getattr(page, "page", page).evaluate(
        "() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done))))"
    )


def steady(page):
    """Wait until the page has its fonts and has stopped moving its labels."""
    page.wait_for_function(STEADY, polling=100, timeout=30000)


def value(page, name: str) -> float:
    """A slider's value. `page` can also be one figure."""
    settle(page)
    return float(page.get_by_role("slider", name=name, exact=True).input_value())


def open_page(browser, url, mode, checks, ready="#figure-4 svg[role=img]"):
    width, touch, theme, layout, zoom, motion = MODES[mode]
    context = browser.new_context(
        viewport={"width": width, "height": 860},
        has_touch=touch,
        color_scheme=theme,
        reduced_motion=motion,
        device_scale_factor=2,
    )
    context.add_init_script(RECORD)
    page = checks.page = context.new_page()
    page.set_default_timeout(20000)
    page.on("pageerror", lambda e: checks.threw(f"page error: {e}"))
    page.goto(url)
    # The dev server is slow while several browsers load the same post.
    checks.opened = urlsplit(page.url).path
    page.wait_for_selector(ready, timeout=60000)
    checks.turning = page.evaluate(HOLD)
    if zoom != 1:
        page.evaluate(
            "([w, z]) => { const s = document.getElementById('root').style; if (w) s.width = w + 'px'; s.zoom = z }",
            [layout, zoom],
        )
    steady(page)
    return page


def shoot(page, folder, browser, name, mode, figures=5):
    if not folder:
        return
    for n in range(1, figures + 1):
        page.locator(f"#figure-{n}").screenshot(
            path=str(Path(folder) / f"{name}-fig{n}-{mode}-{browser}.png")
        )


def showcase(browser, name, base, mode, shots):
    check = Checks(f"{name} {mode} showcase", shots)
    page = open_page(browser, f"{base}/dev/visualization", mode, check)
    touch = MODES[mode][1]
    count, bad = page.evaluate(LABELS, "main")
    check(count > 60, f"only {count} labels")
    turning = [] if MODES[mode][5] == "reduce" else [9, 10]
    check(check.turning == turning, f"figures {check.turning} turned by themselves, not {turning}")
    check(not bad, f"labels {bad}")
    for figure in range(1, 11):
        bad = painted(page, figure)
        check(not bad, f"figure {figure} {bad}")
    small = page.evaluate(CONTROLS, "main")
    check(not small, f"small targets {small}")
    if MODES[mode][3] is None and MODES[mode][4] == 1:
        wide = page.evaluate("document.documentElement.scrollWidth - innerWidth")
        check(wide <= 0, f"page is {wide}px too wide")
    shoot(page, shots, name, "showcase", mode, 10)

    # Figure 1: press or tap the curve where x = -2, right on top of a label.
    box = drawing(page, 1)
    left, right = 31, box["vw"] - 15
    target = at(box, left + (right - left) / 6, box["vh"] / 2)
    (page.touchscreen.tap if touch else page.mouse.click)(*target)
    got = value(page, "Input x")
    check(abs(got + 2) <= 0.1, f"pressed x = -2, got {got}")
    if not touch:
        page.mouse.move(*target)
        page.mouse.down()
        page.mouse.move(*at(box, left + (right - left) * 2 / 3, 90), steps=4)
        page.mouse.up()
        got = value(page, "Input x")
        check(abs(got - 1) <= 0.1, f"dragged to x = 1, got {got}")
        page.mouse.move(*target)
        check(value(page, "Input x") == got, "moved after release")
    slider = page.get_by_role("slider", name="Input x", exact=True)
    before = value(page, "Input x")
    slider.press("ArrowRight")
    check(value(page, "Input x") > before, "arrow key didn't move the slider")

    # Figure 2: drag a handle by its edge, then use the keyboard.
    box = drawing(page, 2)
    top, bottom = 12, box["vh"] - 28
    y = lambda v: bottom - (bottom - top) * v / 10
    handle = page.locator("#figure-2 label").first
    size = handle.evaluate("el => Math.min(el.offsetWidth, el.offsetHeight)")
    check(size >= 44, f"handle is {size}px")
    if not touch:
        page.mouse.move(*at(box, 34 + 8, y(3)))
        page.mouse.down()
        page.mouse.move(*at(box, 34 + 8, y(6)), steps=5)
        page.mouse.up()
        got = value(page, "Left end of the line")
        check(abs(got - 6) <= 0.2, f"dragged handle to 6, got {got}")
    else:
        # Only Chrome can send a finger drag. WebKit's API stops at a tap.
        if name == "chrome":
            swipe(page, *at(box, 34, y(3)), -50)
            check(value(page, "Left end of the line") > 4, "a finger didn't drag the handle")
        check(
            handle.evaluate("el => getComputedStyle(el).touchAction") == "none",
            "handle scrolls the page",
        )
    end = page.get_by_role("slider", name="Right end of the line", exact=True)
    before = value(page, "Right end of the line")
    end.press("ArrowUp")
    check(round(value(page, "Right end of the line") - before, 2) == 0.1, "arrow key on handle")
    ring = page.locator("#figure-2 label").last.evaluate("el => getComputedStyle(el).outlineStyle")
    check(ring == "solid", f"handle focus ring is {ring}")

    # Figure 3: the tooltip stays inside at both ends, by keyboard and pointer.
    box = drawing(page, 3)
    inspector = page.get_by_role("slider", name="Inspect an hour")
    for key, hour in (("Home", 1), ("End", 10)):
        inspector.press(key)
        tip = page.locator("[data-plot-tooltip]")
        over = tip.evaluate(
            "el => { const a = el.getBoundingClientRect(), b = el.parentElement.getBoundingClientRect();"
            "return Math.max(b.left - a.left, a.right - b.right, b.top - a.top, a.bottom - b.bottom) }"
        )
        check(over <= 1, f"tooltip is {over:.1f}px outside at hour {hour}")
        spoken = inspector.get_attribute("aria-valuetext")
        check(spoken.startswith(f"Hour {hour},"), f"spoken value {spoken}")
        if shots:
            page.locator("#figure-3").screenshot(
                path=str(Path(shots) / f"showcase-tooltip-hour{hour}-{mode}-{name}.png")
            )
    # A resting mouse mustn't take over from the keyboard, but a press does.
    middle = at(box, 44 + (box["vw"] - 59) * 0.35, box["vh"] / 2)
    selected = page.locator("[data-plot-tooltip] .katex-html").first
    page.mouse.move(*middle)
    check(selected.text_content() == "10", "hover took over from the keyboard")
    if touch:
        page.touchscreen.tap(*middle)
        page.wait_for_timeout(100)
        check(selected.count() and selected.text_content() == "4", "tap didn't select hour 4")
    else:
        page.mouse.click(*middle)
        check(selected.count() and selected.text_content() == "4", "click didn't select hour 4")
        page.mouse.move(5, 5)
        page.wait_for_timeout(100)
        check(page.locator("[data-plot-tooltip]").count() == 0, "tooltip stayed after leaving")
        page.mouse.move(*middle)
        check(selected.count() and selected.text_content() == "4", "hover didn't select hour 4")
        page.mouse.move(5, 5)
    inspector.focus()
    inspector.evaluate("el => el.blur()")
    check(page.locator("[data-plot-tooltip]").count() == 0, "tooltip stayed after blur")

    # Figure 4: both kinds of stepper.
    page.get_by_role("button", name="Add a term").click()
    check(value(page, "Number of terms") == 4, "stepper didn't advance")
    page.get_by_role("button", name="Remove a term").click()
    check(value(page, "Number of terms") == 3, "stepper didn't go back")

    # Figure 6: a point by pointer, then by keyboard in both step sizes.
    box = drawing(page, 6)
    x = lambda v: 12 + (box["vw"] - 27) * (v + 0.4) / 10.8
    points = page.locator("#figure-6 span:has(> input)")
    size = points.first.evaluate("el => Math.min(el.offsetWidth, el.offsetHeight)")
    check(size >= 44, f"point is {size}px")
    y = points.first.evaluate("el => { const r = el.getBoundingClientRect(); return r.y + r.height / 2 }")
    if not touch:
        page.mouse.move(at(box, x(8), 0)[0], y)
        page.mouse.down()
        page.mouse.move(at(box, x(9), 0)[0], y, steps=5)
        page.mouse.up()
        got = value(page, "Point 4")
        check(abs(got - 9) <= 0.1, f"dragged the last point to 9, got {got}")
        check(value(page, "Point 3") == 4.8, "another point moved too")
    second = page.get_by_role("slider", name="Point 2", exact=True)
    for key, want in (("ArrowRight", 4.1), ("Shift+ArrowRight", 4.11), ("ArrowLeft", 4.01)):
        second.press(key)
        check(value(page, "Point 2") == want, f"{key} moved point 2 to {value(page, 'Point 2')}")

    # Figure 7: the arrows and the bars choose the same group.
    arrow = page.get_by_role("button", name="Next group")
    for group in ("Prime", "Square"):
        arrow.click()
        bar = page.locator(f"#figure-7 button[aria-label^={group}]")
        check(bar.get_attribute("aria-pressed") == "true", f"the arrow didn't choose {group}")
    check(arrow.get_attribute("aria-disabled") == "true", "the arrow goes past the end")
    arrow.press("Enter")
    check(arrow.evaluate("el => el === document.activeElement"), "the arrow lost focus at the end")

    # Figure 8: a selection stays, and the keys step from it.
    weeks = page.get_by_role("slider", name="Forecast by week")
    box = drawing(page, 8, "[aria-hidden]")
    target = at(box, 44 + (box["vw"] - 56) * 3 / 9, box["vh"] / 2)
    (page.touchscreen.tap if touch else page.mouse.click)(*target)
    page.mouse.move(5, 5)
    settle(page)
    week = weeks.get_attribute("aria-valuenow")
    check(week == "4", f"pressed week 4, got {week}")
    weeks.press("ArrowRight")
    settle(page)
    week = weeks.get_attribute("aria-valuenow")
    check(week == "5", f"the arrow key went to week {week}")
    check(weeks.get_attribute("aria-valuetext") == "Week 5, 58%, give or take 10", "the week isn't spoken")
    if shots:
        page.locator("#figure-8").screenshot(path=str(Path(shots) / f"showcase-fig8-week5-{mode}-{name}.png"))

    # Figures 9 and 10: each turns alone, and neither moves the other.
    rotation(page, check, name, 9, "Rotate the bowl", (32, 29), tilts=True)
    rotation(page, check, name, 10, "Rotate the saddle", (60, 30), tilts=False)
    independent(page, check, 9, 10)
    before = view(page, 9)
    for surface in ("Saddle", "Hill"):
        page.locator("#figure-9").get_by_role("button", name=surface, exact=True).click()
        check(view(page, 9) == before, f"choosing the {surface} changed the view")
    if shots:
        page.locator("#figure-9").screenshot(path=str(Path(shots) / f"showcase-fig9-turned-{mode}-{name}.png"))

    # A finger that scrolls past a plot must not change it.
    if touch and name == "chrome":
        box = drawing(page, 1)
        before = value(page, "Input x")
        x, y0 = at(box, box["vw"] * 0.8, box["vh"] * 0.7)
        swipe(page, x, y0, -112)
        check(value(page, "Input x") == before, "scrolling changed the plot")
        # Chrome only cancels a swipe after 15px, so a shorter one ends like a tap.
        for figure, part in ((1, ""), (8, "[aria-hidden]")):
            box = drawing(page, figure, part)
            swipe(page, *at(box, box["vw"] * 0.7, box["vh"] * 0.8), -13)
        check(value(page, "Input x") == before, "a short swipe picked a point")
        check(weeks.get_attribute("aria-valuenow") == week, "a short swipe picked a week")
        two_fingers(page, check)
    if touch:
        action = page.locator("#figure-1 svg[role=img]").evaluate(
            "el => getComputedStyle(el.parentElement).touchAction"
        )
        check(action == "pan-y pinch-zoom", f"plot touch-action is {action}")
    return check


# Frames the page asks for in half a second.
FRAMES = """() => new Promise((done) => {
  const ask = window.requestAnimationFrame;
  let count = 0;
  window.requestAnimationFrame = (run) => { count++; return ask.call(window, run) };
  setTimeout(() => { window.requestAnimationFrame = ask; done(count) }, 500);
})"""

# What document.hidden says, as in a tab in the background.
HIDDEN = """(hidden) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
}"""


def view(page, n):
    """The angle and tilt of a drawing that turns, in degrees."""
    settle(page)
    return tuple(float(v) for v in page.locator(f"#figure-{n} [data-view]").get_attribute("data-view").split())


def moved(before, after):
    """Degrees from one view to another, the short way round."""
    return round((after[0] - before[0] + 180) % 360 - 180, 1), round(after[1] - before[1], 1)


def turns(page, n):
    """Whether a drawing is turning. It goes 8 degrees a second."""
    before = view(page, n)
    page.wait_for_timeout(400)
    return moved(before, view(page, n)) != (0, 0)


def rotation(page, check, name, n, label, first, tilts):
    """What useRotation promises for one figure, which starts and ends paused.

    `first` is the angle and tilt it opens with.
    """
    figure = page.locator(f"#figure-{n}")
    button = lambda text: figure.get_by_role("button", name=text, exact=True)
    paused = lambda: button("Resume rotation").count() == 1
    handle, slider = figure.locator("[data-view]"), figure.get_by_role("slider", name=label, exact=True)
    touch = page.evaluate("navigator.maxTouchPoints > 0")
    press = lambda text: button(text).tap() if touch else button(text).click()
    spot = lambda x, y: at(box, box["vw"] * x, box["vh"] * y)
    check(paused() and not turns(page, n), f"figure {n} didn't stay paused")

    # Pause, resume and reset leave everything around them where it is.
    place = lambda: figure.evaluate(
        "el => [...el.querySelectorAll('button, svg[role=img], [aria-atomic]')].flatMap((e) => {"
        "const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round) })"
    )
    button("Resume rotation").scroll_into_view_if_needed()
    settle(page)
    before = place()
    press("Resume rotation")
    check(turns(page, n), f"figure {n} didn't resume")
    check(slider.get_attribute("aria-valuetext") == "Turning by itself", f"figure {n} reads out every step")
    press("Pause rotation")
    check(paused() and not turns(page, n), f"figure {n} didn't pause")
    check(place() == before, f"pausing figure {n} moved the page")
    press("Resume rotation")
    press("Reset view")
    check(view(page, n) == first and paused(), f"figure {n} reset to {view(page, n)}, not {first}")
    check(place() == before, f"resetting figure {n} moved the page")

    # A drag takes over from wherever the drawing has got to, and holds it.
    press("Resume rotation")
    box = drawing(page, n)
    by = None
    if not touch:
        page.mouse.move(*spot(0.4, 0.4))
        before = view(page, n)
        page.mouse.down()
        page.mouse.move(*spot(0.6, 0.5), steps=6)
        page.mouse.up()
        by = (-60, 10)
    elif name == "chrome":
        hand = Hand(page)
        before = view(page, n)
        hand.down(0, *spot(0.4, 0.4))
        hand.move({0: (box["w"] / 5, 0)})
        hand.move({0: (0, box["h"] / 10)})
        hand.up(0)
        by = (-60, 10)
    if by:
        got = moved(before, view(page, n))
        # It also turned a little by itself before the drag began.
        check(abs(got[0] - by[0]) <= 8, f"a drag turned figure {n} by {got[0]} degrees")
        check(abs(got[1] - (by[1] if tilts else 0)) <= 2, f"a drag tilted figure {n} by {got[1]} degrees")
        check(paused() and not turns(page, n), f"figure {n} went on turning after a drag")
    else:
        press("Pause rotation")
    # A tap or a click is enough to stop it.
    press("Resume rotation")
    box = drawing(page, n)
    (page.touchscreen.tap if touch else page.mouse.click)(*spot(0.5, 0.5))
    settle(page)
    check(paused(), f"pressing figure {n} didn't stop it")

    # Keys turn it, stop it and never scroll the page.
    slider.focus()
    settle(page)
    scroll = page.evaluate("scrollY")
    keys = {"ArrowRight": (-5, 0), "ArrowLeft": (5, 0), "Shift+ArrowRight": (-1, 0)}
    keys |= {"ArrowDown": (0, 5), "ArrowUp": (0, -5)} if tilts else {"ArrowDown": (5, 0), "ArrowUp": (-5, 0)}
    for key, want in keys.items():
        before = view(page, n)
        slider.press(key)
        got = moved(before, view(page, n))
        check(got == want, f"{key} moved figure {n} by {got}")
    said = slider.get_attribute("aria-valuetext")
    check(said.startswith("Turned ") and ("tilted" in said) == tilts, f"figure {n} says {said}")
    press("Resume rotation")
    slider.press("ArrowRight")
    check(paused(), f"a key didn't stop figure {n}")
    slider.press("Home")
    check(view(page, n) == first, f"Home put figure {n} at {view(page, n)}")
    check(page.evaluate("scrollY") == scroll, f"the keys for figure {n} scrolled the page")
    ring = handle.evaluate("el => getComputedStyle(el).outlineStyle")
    check(ring == "solid", f"figure {n} focus ring is {ring}")
    action = handle.evaluate("el => getComputedStyle(el).touchAction")
    check(action == "pan-y pinch-zoom", f"figure {n} touch-action is {action}")

    # Fingers that scroll or zoom the page change neither the view nor the motion.
    if touch and name == "chrome":
        for state in ("paused", "turning"):
            if state == "turning":
                press("Resume rotation")
            before = view(page, n)
            for dy in (-112, 90, -13):
                box = drawing(page, n)
                scroll = page.evaluate("scrollY")
                swipe(page, *spot(0.5, 0.5), dy)
                if abs(dy) > 50:
                    check(page.evaluate("scrollY") != scroll, f"figure {n} blocked a scroll")
            box = drawing(page, n)
            hand = Hand(page)
            hand.down(0, *spot(0.4, 0.5))
            hand.down(1, *spot(0.6, 0.5))
            hand.move({0: (-50, 0), 1: (50, 0)})
            check(page.evaluate("visualViewport.scale") > 1.1, f"figure {n} blocked a pinch")
            hand.up(0)
            hand.up(1)
            hand.cdp.send("Emulation.setPageScaleFactor", {"pageScaleFactor": 1})
            page.wait_for_timeout(100)
            drawing(page, n)
            if state == "paused":
                check(view(page, n) == before, f"scrolling turned figure {n}")
            else:
                check(not paused() and turns(page, n), f"scrolling stopped figure {n}")
        press("Pause rotation")
    press("Reset view")


def independent(page, check, a, b):
    """Two figures that turn, one after the other on the page, both paused."""
    figure = lambda n: page.locator(f"#figure-{n}")
    press = lambda n, text: figure(n).get_by_role("button", name=text, exact=True).evaluate("el => el.click()")
    together = lambda: page.evaluate(
        """(ids) => {
          const boxes = () => ids.map((n) => document.querySelector(`#figure-${n} [data-view]`).getBoundingClientRect());
          const [a, b] = boxes();
          scrollBy(0, (a.bottom + b.top - innerHeight) / 2);
          return boxes().every((r) => r.bottom > 0 && r.top < innerHeight);
        }""",
        [a, b],
    )
    both = lambda: (turns(page, a), turns(page, b))
    check(together(), f"figures {a} and {b} don't fit on one screen")
    page.wait_for_timeout(100)
    press(a, "Resume rotation")
    check(both() == (True, False), f"starting figure {a} left them turning {both()}")
    press(b, "Resume rotation")
    check(both() == (True, True), "two figures can't turn at once")
    for stop in ("Pause rotation", "Reset view"):
        press(a, stop)
        check(both() == (False, True), f"{stop} on figure {a} reached figure {b}")
        press(a, "Resume rotation")
    figure(b).get_by_role("slider").press("ArrowRight")
    together()  # The key brought its own figure into view.
    page.wait_for_timeout(100)
    check(both() == (True, False), f"a key on figure {b} reached figure {a}")
    press(b, "Resume rotation")

    # Off screen, nothing is drawn and no frame is asked for.
    together()
    page.wait_for_timeout(100)
    check(page.evaluate(FRAMES) > 0, "FRAMES doesn't see a drawing that turns")
    page.evaluate("scrollTo(0, 0)")
    page.wait_for_timeout(200)
    away = view(page, a), view(page, b)
    asked = page.evaluate(FRAMES)
    check(asked == 0, f"asked for {asked} frames off screen")
    check((view(page, a), view(page, b)) == away, "a figure turned off screen")
    page.wait_for_timeout(1500)
    together()
    page.wait_for_timeout(100)
    back = moved(away[0], view(page, a))[0]
    check(back < 8, f"figure {a} caught up by {back} degrees")
    check(both() == (True, True), "they didn't carry on when they came back")

    # The same for a tab in the background.
    page.evaluate(HIDDEN, True)
    away = view(page, a)
    asked = page.evaluate(FRAMES)
    check(asked == 0, f"asked for {asked} frames in the background")
    page.wait_for_timeout(1500)
    check(view(page, a) == away, "a figure turned in the background")
    page.evaluate(HIDDEN, False)
    back = moved(away, view(page, a))[0]
    check(back < 8, f"figure {a} caught up by {back} degrees after the background")
    check(both() == (True, True), "they didn't carry on in the foreground")

    # Asking for less motion stops both. The reader can still ask for one.
    motion = page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")
    page.emulate_media(reduced_motion="no-preference")
    settle(page)
    page.emulate_media(reduced_motion="reduce")
    check(both() == (False, False), "they ignored a new preference for less motion")
    check(figure(a).get_by_role("button", name="Resume rotation").count() == 1, "the button still says Pause")
    press(a, "Resume rotation")
    check(both() == (True, False), "a reader who prefers less motion couldn't ask for it")
    press(a, "Pause rotation")
    page.emulate_media(reduced_motion="no-preference")
    check(both() == (False, False), "taking the preference back started them again")
    page.emulate_media(reduced_motion="reduce" if motion else "no-preference")
    press(a, "Reset view")
    press(b, "Reset view")


def swipe(page, x, y, dy):
    """One finger moving vertically in Chrome."""
    hand = Hand(page)
    hand.down(0, x, y)
    hand.move({0: (0, dy)})
    hand.up(0)


# Where the page last saw each finger. Scrolling and pinching take a finger away.
FINGERS = """() => {
  if (window.fingers) return;
  window.fingers = {};
  const at = (event) => { window.fingers[event.pointerId] = [event.clientX, event.clientY] };
  addEventListener('pointerdown', (event) => { delete window.fingers.gone; at(event) }, true);
  addEventListener('pointermove', at, true);
  addEventListener('pointercancel', () => { window.fingers.gone = true }, true);
}"""
ARRIVED = """([x, y]) => window.fingers.gone
  || Object.values(window.fingers).some(([a, b]) => Math.hypot(a - x, b - y) < 2)"""


class Hand:
    """Real fingers in Chrome, each with its own number."""

    def __init__(self, page):
        self.page = page
        page.evaluate(FINGERS)
        self.cdp = page.context.new_cdp_session(page)
        self.at = {}

    def send(self, kind, fingers):
        points = [{"id": f, "x": self.at[f][0], "y": self.at[f][1]} for f in fingers]
        self.cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
        settle(self.page)

    def down(self, finger, x, y):
        self.at[finger] = (x, y)
        self.send("touchStart", self.at)

    def move(self, by, steps=8):
        start = dict(self.at)
        for i in range(1, steps + 1):
            for f, (dx, dy) in by.items():
                self.at[f] = (start[f][0] + dx * i / steps, start[f][1] + dy * i / steps)
            self.send("touchMove", self.at)
        # A busy browser delivers the last move late, so wait until it is there.
        # A finger too still to count as moving never arrives.
        for finger in by:
            try:
                self.page.wait_for_function(ARRIVED, arg=self.at[finger], timeout=500)
            except TimeoutError:
                pass
        settle(self.page)

    def up(self, finger):
        # Chrome lifts the finger in the list, or every finger if it is empty.
        self.send("touchEnd", [finger] if len(self.at) > 1 else [])
        del self.at[finger]


def two_fingers(page, check):
    """A second finger never picks, never ends a drag, and can zoom the page."""
    hand = Hand(page)
    name = "Left end of the line"
    box = drawing(page, 2)
    x, y = at(box, 34, box["vh"] - 28 - (box["vh"] - 40) * value(page, name) / 10)
    hand.down(0, x - 8, y)
    hand.move({0: (0, 24)})
    held = value(page, name)
    hand.down(1, x + 8, y + 24)
    hand.move({1: (0, -30)})
    check(value(page, name) == held, "a second finger moved the handle")
    hand.up(1)
    hand.move({0: (0, -48)})
    check(value(page, name) > held, "a second finger ended the handle's drag")
    hand.up(0)

    box = drawing(page, 1)
    inside = lambda fx, fy: at(box, box["vw"] * fx, box["vh"] * fy)
    hand.down(0, *inside(0.3, 0.4))
    hand.move({0: (30, 0)})
    held = value(page, "Input x")
    hand.down(1, *inside(0.8, 0.6))
    check(value(page, "Input x") == held, "a second finger picked a point")
    hand.up(1)
    check(value(page, "Input x") == held, "lifting a second finger picked a point")
    hand.move({0: (30, 0)})
    check(value(page, "Input x") > held, "a second finger ended the drag")
    hand.up(0)

    # The other finger may land in the plot, on the page above it.
    held = value(page, "Input x")
    for where, second in (("in", inside(0.75, 0.6)), ("above", inside(0.75, -0.25))):
        for first_up in (0, 1):
            hand.down(0, *inside(0.45, 0.5))
            hand.down(1, *second)
            hand.move({0: (-60, 0), 1: (60, 0)})
            scale = page.evaluate("visualViewport.scale")
            check(scale > 1.1, f"pinch with a finger {where} the plot zoomed to {scale:.2f}")
            hand.up(first_up)
            hand.up(1 - first_up)
            check(value(page, "Input x") == held, f"pinch with a finger {where} the plot picked")
            hand.cdp.send("Emulation.setPageScaleFactor", {"pageScaleFactor": 1})
            page.wait_for_timeout(100)
            # Zooming out can leave the page scrolled a little.
            box = drawing(page, 1)

    # Two still fingers aren't a tap, and the next tap works.
    hand.down(0, *inside(0.2, 0.5))
    hand.down(1, *inside(0.8, 0.5))
    hand.up(0)
    hand.up(1)
    check(value(page, "Input x") == held, "a two-finger tap picked a point")
    page.touchscreen.tap(*inside(0.2, 0.5))
    check(value(page, "Input x") < held, "a tap after two fingers didn't pick")


# Whether a tooltip leaves the plot it belongs to, in rendered pixels.
OVER = """(el) => {
  const a = el.getBoundingClientRect(), b = el.parentElement.getBoundingClientRect();
  return Math.max(b.left - a.left, a.right - b.right, b.top - a.top, a.bottom - b.bottom);
}"""


def linear(browser, name, base, mode, shots):
    check = Checks(f"{name} {mode} linear", shots)
    page = open_page(browser, f"{base}/blog/linear-regression", mode, check, "#figure-5 svg[role=img]")
    touch = MODES[mode][1]
    zoomed = MODES[mode][3] is not None or MODES[mode][4] != 1
    figure = lambda n: page.locator(f"#figure-{n}")
    press = page.touchscreen.tap if touch else page.mouse.click
    button = lambda n, text: figure(n).get_by_role("button", name=text, exact=True)
    caption = lambda n: figure(n).locator("[aria-atomic]").inner_text()
    regions = page.locator("[data-region]:visible").evaluate_all(
        "els => els.map((el) => `[data-region=${el.dataset.region}]`)"
    )
    check(len(regions) == (1 if mode in ("phone", "small-phone", "zoom-200") else 2), f"regions {regions}")

    def labels(when):
        plots = [(1, "", 13), (2, "", 12), (3, "", 12), (5, "", 16)]
        for n, part, least in plots + [(4, r, 2) for r in regions]:
            count, bad = page.evaluate(LABELS, f"#figure-{n} {part}")
            check(count == least, f"figure {n} {part} has {count} labels {when}")
            check(not bad, f"figure {n} {part} labels {when} {bad}")
            bad = painted(page, n, part)
            check(not bad, f"figure {n} {part} {when} {bad}")

    def fits(when):
        if not zoomed:
            wide = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(wide <= 0, f"page is {wide}px too wide {when}")
        cut = page.evaluate(
            "[...document.querySelectorAll('figure[id] .overflow-x-auto')]"
            ".filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent.slice(0, 40))"
        )
        check(not cut, f"equations scroll {when} {cut}")

    labels("at first")
    fits("at first")
    for n in range(1, 6):
        small = page.evaluate(CONTROLS, f"#figure-{n}")
        check(not small, f"figure {n} small targets {small}")
    shoot(page, shots, name, "linear", mode)

    # Figure 1: both handles, by pointer and keyboard, then the solver.
    left, right = "Left end of the line", "Right end of the line"
    box = drawing(page, 1)
    x = lambda v: 31 + (box["vw"] - 55) * (v + 0.4) / 10.8
    y = lambda v: box["vh"] - 28 - (box["vh"] - 48) * (v + 6) / 48
    check(value(page, left) == 4 and value(page, right) == 26.5, "handles start elsewhere")
    check("596.40" in figure(1).inner_text(), "RSS at the start")
    clear = figure(1).locator("label > span").first.evaluate(
        """(dot) => {
          const { left } = dot.getBoundingClientRect();
          return [...document.querySelectorAll('#figure-1 .plot-label')].filter((el) => /^(0|10)$/.test(
            el.querySelector('.katex-html').textContent) && el.style.transform.includes('-100%'))
            .every((el) => el.getBoundingClientRect().right <= left);
        }"""
    )
    check(clear, "the left handle covers a tick label")
    # The mouse moves in whole screen pixels, which are 3 units of a shrunk page.
    slack = 0.3 if MODES[mode][4] >= 1 else 0.6
    if not touch:
        page.mouse.move(*at(box, x(10) + 6, y(26.5)))
        page.mouse.down()
        page.mouse.move(*at(box, x(10) + 6, y(33)), steps=5)
        page.mouse.up()
        got = value(page, right)
        check(abs(got - 33) <= slack, f"dragged the right end to 33, got {got}")
        check(value(page, left) == 4, "the left end moved too")
        page.mouse.move(*at(box, x(0), y(4)))
        page.mouse.down()
        page.mouse.move(*at(box, x(0), y(-5.8)), steps=5)
        page.mouse.up()
        slope = value(page, "Slope")
        check(slope == 3.5, f"the slope stops at its limit, got {slope}")
        check(value(page, right) == got, "the right end moved too")
    elif name == "chrome":
        swipe(page, *at(box, x(10), y(26.5)), -20)
        check(value(page, right) > 27, "a finger didn't drag the right end")
    before = value(page, right)
    page.get_by_role("slider", name=right, exact=True).press("ArrowDown")
    check(value(page, right) < before, "arrow key on the right end")
    before = value(page, left)
    page.get_by_role("slider", name=left, exact=True).press("ArrowUp")
    check(value(page, left) > before, "arrow key on the left end")
    page.get_by_role("slider", name="Intercept", exact=True).fill("-5")
    check(value(page, left) == -5, "the intercept slider didn't move the left end")
    fits("at the lowest intercept")
    # One slider step from the fit, which shows the same RSS without being it.
    for slope, words in (("3.05", "Almost the minimum"), ("3.06", "How close are you")):
        page.get_by_role("slider", name="Intercept", exact=True).fill("0.47")
        page.get_by_role("slider", name="Slope", exact=True).fill(slope)
        check(words in caption(1), f"caption at slope {slope}: {caption(1)}")
        fits(f"at slope {slope}")
    button(1, "Fit least squares").click()
    text = figure(1).inner_text()
    check("309.34" in text and "That’s the minimum" in text, "the fit isn't the minimum")
    spoken = page.get_by_role("slider", name=left, exact=True).get_attribute("aria-valuetext")
    check(spoken == "0.48", f"left end says {spoken}")

    # Figure 2: choose a point, then compare the three drawings.
    box = drawing(page, 2)
    press(*at(box, x(6.53), box["vh"] / 3))
    check(value(page, "Observation") == 33, f"pressed 33, got {value(page, 'Observation')}")
    squares = lambda: figure(2).locator("svg[role=img] g rect").evaluate_all(
        "els => els.map((el) => { const r = el.getBoundingClientRect(); return r.width - r.height })"
    )
    for text, count in (("Residuals", 0), ("One square", 1), ("All squares", 50)):
        button(2, text).click()
        sides = squares()
        check(len(sides) == count, f"{text} drew {len(sides)}")
        check(all(abs(d) < 0.6 for d in sides), f"{text} aren't square")
    for n in (1, 25, 49, 50):
        page.get_by_role("slider", name="Observation", exact=True).fill(str(n))
        over = figure(2).locator("[data-plot-tooltip]").evaluate(OVER)
        check(over <= 1, f"tooltip is {over:.1f}px outside at observation {n}")
        check(f"Observation {n} " in page.locator("#figure-2 svg[role=img]").get_attribute("aria-label"), f"spoken observation {n}")
    if touch and name == "chrome":
        box = drawing(page, 2)
        swipe(page, *at(box, box["vw"] * 0.4, box["vh"] * 0.7), -112)
        check(value(page, "Observation") == 50, "scrolling changed the observation")

    # Figure 3: every split of the weight gives the same line.
    button(3, "Duplicate the predictor").click()
    for share in ("0", "1", "0.3"):
        page.get_by_role("slider", name="Share on the first copy").fill(share)
        check("309.340" in figure(3).inner_text(), f"RSS changed at share {share}")
    button(3, "Split equally").click()
    check(value(page, "Share on the first copy") == 0.5, "didn't split equally")
    check(figure(3).inner_text().count("1.524") >= 2, "the halves differ")
    check("That’s the SVD solution" in caption(3), "caption for the SVD solution")

    # Figure 4: press an axis to set the radius, and compare the two minima.
    check("Lasso sets" in caption(4), "Lasso isn't at the corner at first")
    for region in regions:
        box = drawing(page, 4, region)
        unit = (box["vw"] - 8) / 8.4
        press(*at(box, 4 + unit * (3.8 + 2), 4 + unit * 4.1))
        got = value(page, "Radius t")
        check(abs(got - 2) <= 0.051, f"pressed a radius of 2 in {region}, got {got}")
        button(4, "Reset radius").click()
    for radius, words in (("2", "Both coefficients"), ("2.6", "Ridge reaches"), ("3.5", "Both regions")):
        page.get_by_role("slider", name="Radius t").fill(radius)
        check(words in caption(4), f"caption at radius {radius}")
    if len(regions) == 1:
        page.get_by_role("slider", name="Radius t").fill("1.05")
        button(4, "Ridge").click()
        page.wait_for_selector("[data-region=Ridge] svg[role=img]")
        check(not page.locator("[data-region=Lasso]").is_visible(), "both regions on a phone")
        check("Switch to Lasso" in caption(4), "caption for Ridge on a phone")
        regions = ["[data-region=Ridge]"]

    # Figure 5: press a penalty, and switch methods at that penalty.
    box = drawing(page, 5)
    press(*at(box, 31 + (box["vw"] - 57) * 3 / 5, box["vh"] / 4))
    got = value(page, "Penalty lambda")
    check(abs(got - 3) <= 0.051, f"pressed a penalty of 3, got {got}")
    page.get_by_role("slider", name="Penalty lambda").fill("3")
    zeros = lambda: page.locator("#figure-5 svg[role=img]").get_attribute("aria-label").count("zero")
    for method, count in (("Ridge", 0), ("Elastic Net", 2), ("Lasso", 3)):
        button(5, method).click()
        check(zeros() == count, f"{method} has {zeros()} zeros")
    # The next Elastic Net path reaches zero at 6.2, past the end of the slider.
    button(5, "Elastic Net").click()
    for penalty, more in (("4.15", True), ("4.2", False), ("5", False)):
        page.get_by_role("slider", name="Penalty lambda").fill(penalty)
        check(("Increase the penalty" in caption(5)) == more, f"hint at {penalty}: {caption(5)}")
        fits(f"at penalty {penalty}")
    page.get_by_role("slider", name="Penalty lambda").fill("3")
    button(5, "Lasso").click()

    # Everything open and changed.
    for summary in page.locator("figure[id] summary").all():
        summary.click()
    labels("after changes")
    fits("with the workings open")
    if shots:
        for n in range(1, 6):
            figure(n).screenshot(path=str(Path(shots) / f"linear-fig{n}-changed-{mode}-{name}.png"))

    # The docstrings start folded, and copying takes them along anyway.
    page.evaluate(
        "Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.copied = t } } })"
    )
    for function in ("OLS", "SVD_OLS"):
        code = page.locator("pre", has_text=f"def {function}(")
        toggle = code.get_by_role("button")
        inside = code.get_by_text("Perform Ordinary Least Squares")
        check(toggle.evaluate("el => el.offsetHeight") >= 44, f"{function} docstring target")
        check(not inside.is_visible(), f"{function} docstring starts open")
        page.locator("[data-slot=card]", has=code).get_by_role("button", name="Copy").click()
        copied = page.evaluate("window.copied")
        check(
            copied.startswith(f"def {function}(X, y):\n    \"\"\"\n    Perform") and "docstring" not in copied,
            f"{function} copied without its docstring",
        )
        toggle.focus()
        page.keyboard.press("Enter")
        check(inside.is_visible(), f"{function} docstring didn't open")
        check(toggle.get_attribute("aria-expanded") == "true", f"{function} aria-expanded")

    if not zoomed:
        sketches(page, check)
    sideways(page, check)
    used(page, check, touch, POSTS["blog/linear-regression"]["figures"])
    return check


def sketches(page, check):
    """The sketches at the top lead to their figures."""
    # React gives an element new props whenever it is rendered again. A jump has
    # to wait for that, so it must leave the article's text and code alone. This
    # catches the work itself, which a fast machine hides from the pause below.
    text = page.locator(".prose :is(p, pre):not(figure *, nav *)")
    props = "el[Object.keys(el).find((key) => key.startsWith('__reactProps$'))]"
    count = text.evaluate_all(f"(all) => {{ window.drawn = all.map((el) => [el, {props}]); return drawn.filter(([, props]) => props).length }}")
    check(count > 0, "no article text to watch during the jumps")
    for link in page.locator("nav[aria-label='Interactive figures'] a").all():
        link.scroll_into_view_if_needed()
        link.click()
        page.wait_for_timeout(100)
        target = page.locator(link.get_attribute("href"))
        top = target.evaluate("el => el.getBoundingClientRect().top")
        check(-1 <= top <= 60, f"{link.get_attribute('href')} is {top:.0f}px down after a jump")
    settle(page)
    again = page.evaluate(f"drawn.filter(([el, props]) => {props} !== props).length")
    check(again == 0, f"the jumps rendered {again} of {count} paragraphs and code blocks again")


def sideways(page, check):
    """Every wide equation and code block, end to end from the keyboard."""
    settle(page)
    bad = page.evaluate(SIDEWAYS, BLOCKS)
    check(not bad, f"wide maths or code {bad}")
    if bad:
        return
    for i, tag in page.evaluate(WIDE, BLOCKS):
        box, what = page.locator(BLOCKS).nth(i), f"{tag} {i}"
        focused = lambda: box.evaluate("el => el === document.activeElement")
        # Shift+Tab then Tab, so that the browser and not a script puts it there.
        box.focus()
        page.keyboard.press("Shift+Tab")
        check(not focused(), f"{what} traps Shift+Tab")
        page.keyboard.press("Tab")
        check(focused(), f"Tab doesn't reach {what}")
        style, width = box.evaluate("el => [getComputedStyle(el).outlineStyle, parseFloat(getComputedStyle(el).outlineWidth)]")
        # More when the page is shrunk, as a ring is at least a screen pixel.
        check(style == "solid" and width >= 2, f"{what} focus ring is {style} {width}px")
        # How far is left to go, from the scroll itself.
        for key, left, cue in (
            ("ArrowRight", "el => el.scrollWidth - el.clientWidth - el.scrollLeft", "start"),
            ("ArrowLeft", "el => el.scrollLeft", "end"),
        ):
            for _ in range(80):
                if box.evaluate(left) <= 1:
                    break
                page.keyboard.press(key)
                page.wait_for_timeout(50)
            settle(page)
            check(box.evaluate(left) <= 1, f"{key} left {box.evaluate(left)}px of {what} hidden")
            more = box.get_attribute("data-more")
            check(more == cue, f"after {key}, {what} marks {more}, not {cue}")
        page.keyboard.press("Tab")
        check(not focused(), f"{what} traps Tab")


def reading(browser, name, base, mode, shots):
    """A post without figures, for its wide equation and plain code block."""
    check = Checks(f"{name} {mode} reading", shots)
    page = open_page(browser, f"{base}/blog/ppo", mode, check, "main pre")
    width, touch, _, layout, zoom, _ = MODES[mode]
    tags = page.locator(BLOCKS).evaluate_all("els => els.map((el) => el.localName)")
    check(sorted(tags) == ["pre", "span"], f"found {tags}, not one equation and one code block")
    sideways(page, check)
    if layout is None and zoom == 1:
        # Turning a phone, or resizing a window, adds and removes the tab stops.
        for now in (width, 1280, 320):
            page.set_viewport_size({"width": now, "height": 860})
            settle(page)
            wide = sorted(tag for _, tag in page.evaluate(WIDE, BLOCKS))
            check(wide == (["pre", "span"] if now < 500 else []), f"{wide} hide something at {now}px")
            bad = page.evaluate(SIDEWAYS, BLOCKS)
            check(not bad, f"wide maths or code at {now}px {bad}")
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(over <= 0, f"page is {over}px too wide at {now}px")
    if touch and name == "chrome":
        box = page.locator("main .katex-display")
        box.scroll_into_view_if_needed()
        area = box.bounding_box()
        page.context.new_cdp_session(page).send(
            "Input.synthesizeScrollGesture",
            {"x": area["x"] + area["width"] / 2, "y": area["y"] + area["height"] / 2, "xDistance": -400},
        )
        settle(page)
        left = box.evaluate("el => el.scrollWidth - el.clientWidth - el.scrollLeft")
        check(left <= 1, f"a finger left {left}px of the equation hidden")
    if shots:
        page.locator("main .katex-display").screenshot(path=str(Path(shots) / f"reading-{mode}-{name}.png"))
    return check


def comparison(browser, name, base, mode, shots):
    """A post that compares code side by side. Each panel is named by its heading."""
    check = Checks(f"{name} {mode} comparison", shots)
    page = open_page(browser, f"{base}/blog/tools-as-ux-for-the-model", mode, check, "main pre")
    sideways(page, check)
    names = page.evaluate(
        """() => [...document.querySelectorAll('main [data-slot=card-content] > pre')]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => [el.closest('[data-slot=card]').querySelector('p').textContent, el.ariaLabel])"""
    )
    if mode == "small-phone":  # They all fit at 390px.
        check(names, "no comparison is wide at 320px")
    wrong = [pair for pair in names if pair[1] != f"{pair[0]}, scrolls sideways"]
    check(not wrong, f"comparisons not named by their headings {wrong}")
    return check


def workers(most):
    """How many browsers to run at once. More than one per CPU makes them late."""
    return min(most, os.cpu_count() or 1)


def launch(p, name, **options):
    """The installed Chrome, or with CHROME_CHANNEL=chromium the one Playwright pins."""
    if name == "webkit":
        return p.webkit.launch(executable_path=os.environ.get("WEBKIT_EXECUTABLE"))
    return p.chromium.launch(channel=os.environ.get("CHROME_CHANNEL", "chrome"), **options)


def stopped(check, error):
    """Reports an error that ended a run early, with a picture of where."""
    line = next(f for f in reversed(traceback.extract_tb(error.__traceback__)) if "tests/browser" in f.filename)
    text = (str(error).splitlines() or [""])[0]
    check(False, f"stopped at {Path(line.filename).name}:{line.lineno}: {type(error).__name__}: {text[:300]}")


def run(job):
    name, mode, page, base, shots, path = job
    with sync_playwright() as p:
        browser = launch(p, name)
        check = Checks(f"{name} {mode} {page.__name__}", shots)
        try:
            check = page(browser, name, base, mode, shots)
        except Exception as error:
            # A missing control stops this page, but not the others.
            check = Checks.current
            stopped(check, error)
        # A copied check can pass on the post it came from.
        check(check.opened == path, f"{page.__name__}() opened {check.opened}, not {path}")
        check.finish()
        browser.close()
    return check.name, check.passed, check.failed


def report(results):
    """Prints each run as it ends, so a run cut short still has a log."""
    bad = 0
    for name, passed, failed in results:
        print(f"{'FAIL' if failed else 'ok  '} {name}: {passed} passed", flush=True)
        for line in failed:
            print(f"     {line}", flush=True)
        bad += bool(failed)
    print(f"{bad} runs failed" if bad else "Every run passed")
    return bad


def ready(server, port):
    """Waits for a server this script started."""
    for _ in range(300):
        try:
            urllib.request.urlopen(f"http://localhost:{port}/", timeout=2)
            return server
        except OSError:
            if server.poll() is not None:
                break
            time.sleep(0.2)
    server.terminate()
    sys.exit(f"No server started on port {port}")


def serve():
    # Not through npx, which would leave Vite running after terminate().
    server = subprocess.Popen(
        ["node", "node_modules/vite/bin/vite.js", "--port", str(PORT), "--strictPort"],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
    )
    return ready(server, PORT)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", choices=["chrome", "webkit"])
    parser.add_argument("--page")
    parser.add_argument("--url")
    parser.add_argument("--shots")
    args = parser.parse_args()
    if args.shots:
        Path(args.shots).mkdir(parents=True, exist_ok=True)
    # Here, as articles.py uses the helpers above.
    import articles

    # Only a post's own functions, so posts.json can't name showcase or a helper.
    checks = {"linear": linear} | {n: f for n, f in vars(articles).items() if getattr(f, "__module__", "") == "articles"}
    if unknown := [post["check"] for post in POSTS.values() if post["check"] not in checks]:
        parser.error(f"posts.json names checks that no post has: {unknown}")
    pages = {"/dev/visualization": showcase, "/blog/ppo": reading, "/blog/tools-as-ux-for-the-model": comparison} | {f"/{path}": checks[post["check"]] for path, post in POSTS.items()}
    pages = {path: page for path, page in pages.items() if args.page in (None, page.__name__)}
    if not pages:
        parser.error(f"no page is called {args.page}")
    browsers = [args.browser] if args.browser else ["chrome", "webkit"]
    server = None if args.url else serve()
    base = args.url or f"http://localhost:{PORT}"
    jobs = [(b, m, page, base, args.shots, path) for path, page in pages.items() for m in MODES for b in browsers]
    try:
        with ProcessPoolExecutor(workers(4)) as pool:
            bad = report(pool.map(run, jobs))
    finally:
        if server:
            server.terminate()
    sys.exit(bool(bad))


if __name__ == "__main__":
    # articles.py imports this file by name, so run that copy and not a second one.
    import figures

    figures.main()
