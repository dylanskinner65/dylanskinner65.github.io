# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=11", "playwright>=1.50"]
# ///
"""Checks the shared figure components in real browsers, including when zoomed.

Run with `npm run test:figures`. It starts a dev server, then checks
/dev/visualization and the XGBoost post in Chrome and WebKit at desktop, phone
and zoomed sizes. WebKit is the browser that once moved KaTeX labels away from
their axes under zoom, so a run without it proves little.

  --browser chrome     run one browser
  --url URL            use a server that is already running
  --shots DIR          also save a screenshot of every figure

Chrome is the installed one. For WebKit, run `uvx playwright install webkit` or
point WEBKIT_EXECUTABLE at a build.
"""

import argparse
import io
import os
import subprocess
import sys
import time
import urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import Page, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PORT = 5312

# name: (viewport width, touch, theme, layout width when fitted, CSS zoom)
MODES = {
    "desktop": (1280, False, "light", None, 1),
    "phone": (390, True, "dark", None, 1),
    "small-phone": (320, True, "light", None, 1),
    # A desktop page shrunk to fit a phone, as in an embedded preview.
    "fitted": (360, False, "dark", 1120, 360 / 1120),
    "zoom-150": (1280, False, "dark", None, 1.5),
    "zoom-200": (1280, False, "light", None, 2),
}

# Compares each label with the SVG it annotates, in rendered pixels.
LABELS = """(root) => {
  const bad = [];
  let count = 0;
  for (const label of document.querySelectorAll(`${root} .plot-label:not([data-plot-tooltip])`)) {
    const svg = label.parentElement.querySelector('svg[role=img]').getBoundingClientRect();
    const box = label.getBoundingClientRect();
    const size = parseFloat(getComputedStyle(label).fontSize);
    const katex = label.querySelector('.katex');
    const scale = svg.height / label.parentElement.querySelector('svg[role=img]').viewBox.baseVal.height;
    const anchor = { '0%': 0, '-50%': 0.5, '-100%': 1 }[label.style.transform.match(/translate\\((-?\\d+%)/)[1]];
    const wantX = svg.left + svg.width * parseFloat(label.style.left) / 100;
    const wantY = svg.top + svg.height * parseFloat(label.style.top) / 100;
    const text = label.querySelector('.katex-html').textContent;
    count++;
    const off = [box.left + box.width * anchor - wantX, box.top + box.height / 2 - wantY];
    if (Math.max(...off.map(Math.abs)) > 1) bad.push(`${text}: ${off.map((v) => v.toFixed(1))} px from its mark`);
    if (box.left < svg.left - 1 || box.right > svg.right + 1 || box.top < svg.top - 1 || box.bottom > svg.bottom + 1)
      bad.push(`${text}: outside the plot`);
    if (Math.abs(parseFloat(getComputedStyle(katex).fontSize) - size) > 0.1) bad.push(`${text}: KaTeX isn't the label's size`);
    if (size < 12) bad.push(`${text}: ${size}px`);
    // The glyphs, not only their box, must follow the zoom.
    const glyphs = katex.querySelector('.katex-html').getBoundingClientRect().height / scale;
    if (glyphs < size * 0.5 || glyphs > size * 4) bad.push(`${text}: ${glyphs.toFixed(1)}px tall at size ${size}`);
    if (getComputedStyle(label).pointerEvents !== 'none') bad.push(`${text}: blocks the pointer`);
  }
  return [count, bad];
}"""

CONTROLS = """(root) => [...document.querySelectorAll(`${root} :is(button, input:not(.sr-only), summary)`)]
  .filter((el) => el.offsetHeight && el.offsetHeight < 44)
  .map((el) => `${el.ariaLabel ?? el.textContent}: ${el.offsetHeight}px tall`)"""


class Checks:
    def __init__(self, name: str):
        self.name, self.failed, self.passed = name, [], 0

    def __call__(self, ok: object, what: str):
        if ok:
            self.passed += 1
        else:
            self.failed.append(f"{self.name}: {what}")


def drawing(page: Page, figure: int):
    """The figure's plot as a rendered box, scrolled into view."""
    svg = page.locator(f"#figure-{figure} svg[role=img]").first
    # Browsers disagree on scrollIntoView units under CSS zoom, so measure.
    svg.evaluate("el => scrollBy(0, el.getBoundingClientRect().top - innerHeight / 4)")
    page.wait_for_timeout(60)
    return svg.evaluate(
        "el => { const r = el.getBoundingClientRect(), v = el.viewBox.baseVal;"
        "return { x: r.x, y: r.y, w: r.width, h: r.height, vw: v.width, vh: v.height } }"
    )


def painted(page: Page, figure: int, selector: str = ".plot-label:not([data-plot-tooltip])"):
    """Labels whose pixels aren't where their box is.

    Under zoom, WebKit can report the right box for a label and paint it
    somewhere else, so measuring alone misses the bug this file exists for.
    """
    box = drawing(page, figure)
    style = page.add_style_tag(
        content=f"#figure-{figure} svg[role=img] {{ visibility: hidden }}"
        f"#figure-{figure} :is({selector}) * {{ visibility: visible; color: #f0f !important }}"
    )
    page.wait_for_timeout(60)
    labels = page.locator(f"#figure-{figure} :is({selector})").evaluate_all(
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


def value(page: Page, name: str) -> float:
    return float(page.get_by_role("slider", name=name, exact=True).input_value())


def open_page(browser, url, mode, checks):
    width, touch, theme, layout, zoom = MODES[mode]
    context = browser.new_context(
        viewport={"width": width, "height": 860},
        has_touch=touch,
        color_scheme=theme,
        device_scale_factor=2,
    )
    page = context.new_page()
    page.set_default_timeout(20000)
    page.on("pageerror", lambda e: checks(False, f"page error: {e}"))
    page.goto(url)
    page.wait_for_selector("#figure-4 svg[role=img]")
    page.evaluate("document.fonts.ready")
    if zoom != 1:
        page.evaluate(
            "([w, z]) => { const s = document.getElementById('root').style; if (w) s.width = w + 'px'; s.zoom = z }",
            [layout, zoom],
        )
    page.wait_for_timeout(250)
    return page


def shoot(page, folder, browser, name, mode, figures=5):
    if not folder:
        return
    for n in range(1, figures + 1):
        page.locator(f"#figure-{n}").screenshot(
            path=str(Path(folder) / f"{name}-fig{n}-{mode}-{browser}.png")
        )


def showcase(browser, name, base, mode, shots):
    check = Checks(f"{name} {mode} showcase")
    page = open_page(browser, f"{base}/dev/visualization", mode, check)
    touch = MODES[mode][1]
    count, bad = page.evaluate(LABELS, "main")
    check(count > 40, f"only {count} labels")
    check(not bad, f"labels {bad}")
    for figure in range(1, 6):
        bad = painted(page, figure)
        check(not bad, f"figure {figure} {bad}")
    small = page.evaluate(CONTROLS, "main")
    check(not small, f"small targets {small}")
    if MODES[mode][3] is None and MODES[mode][4] == 1:
        wide = page.evaluate("document.documentElement.scrollWidth - innerWidth")
        check(wide <= 0, f"page is {wide}px too wide")
    shoot(page, shots, name, "showcase", mode)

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

    # A finger that scrolls past a plot must not change it.
    if touch and name == "chrome":
        box = drawing(page, 1)
        before = value(page, "Input x")
        x, y0 = at(box, box["vw"] * 0.8, box["vh"] * 0.7)
        swipe(page, x, y0, -112)
        check(value(page, "Input x") == before, "scrolling changed the plot")
        two_fingers(page, check)
    if touch:
        action = page.locator("#figure-1 svg[role=img]").evaluate(
            "el => getComputedStyle(el.parentElement).touchAction"
        )
        check(action == "pan-y pinch-zoom", f"plot touch-action is {action}")
    page.context.close()
    return check


def swipe(page, x, y, dy):
    """One finger moving vertically in Chrome."""
    hand = Hand(page)
    hand.down(0, x, y)
    hand.move({0: (0, dy)})
    hand.up(0)


class Hand:
    """Real fingers in Chrome, each with its own number."""

    def __init__(self, page):
        self.page = page
        self.cdp = page.context.new_cdp_session(page)
        self.at = {}

    def send(self, kind, fingers):
        points = [{"id": f, "x": self.at[f][0], "y": self.at[f][1]} for f in fingers]
        self.cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
        # Chrome holds moves back until the next frame.
        self.page.wait_for_timeout(20)

    def down(self, finger, x, y):
        self.at[finger] = (x, y)
        self.send("touchStart", self.at)

    def move(self, by, steps=8):
        start = dict(self.at)
        for i in range(1, steps + 1):
            for f, (dx, dy) in by.items():
                self.at[f] = (start[f][0] + dx * i / steps, start[f][1] + dy * i / steps)
            self.send("touchMove", self.at)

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

    # Two still fingers aren't a tap, and the next tap works.
    hand.down(0, *inside(0.2, 0.5))
    hand.down(1, *inside(0.8, 0.5))
    hand.up(0)
    hand.up(1)
    check(value(page, "Input x") == held, "a two-finger tap picked a point")
    page.touchscreen.tap(*inside(0.2, 0.5))
    check(value(page, "Input x") < held, "a tap after two fingers didn't pick")


def xgboost(browser, name, base, mode, shots):
    check = Checks(f"{name} {mode} xgboost")
    page = open_page(browser, f"{base}/blog/xgboost", mode, check)
    page.wait_for_selector("#figure-5 fieldset")
    for figure, least in ((1, 10), (2, 13), (3, 12), (4, 14)):
        count, bad = page.evaluate(LABELS, f"#figure-{figure}")
        check(count >= least, f"figure {figure} has {count} labels")
        check(not bad, f"figure {figure} labels {bad}")
        bad = painted(page, figure)
        check(not bad, f"figure {figure} {bad}")
    shoot(page, shots, name, "xgboost", mode)
    box = drawing(page, 2)
    left, right = 31, box["vw"] - 15
    target = at(box, left + (right - left) * 0.65 / 3.3, box["vh"] / 2)
    (page.touchscreen.tap if MODES[mode][1] else page.mouse.click)(*target)
    got = value(page, "Proposed update")
    check(abs(got + 1) <= 0.05, f"pressed an update of -1, got {got}")
    page.context.close()
    return check


def run(job):
    name, mode, base, shots = job
    with sync_playwright() as p:
        if name == "chrome":
            browser = p.chromium.launch(channel="chrome")
        else:
            browser = p.webkit.launch(executable_path=os.environ.get("WEBKIT_EXECUTABLE"))
        done = [f(browser, name, base, mode, shots) for f in (showcase, xgboost)]
        browser.close()
    return [(c.name, c.passed, c.failed) for c in done]


def serve():
    # Not through npx, which would leave Vite running after terminate().
    server = subprocess.Popen(
        ["node", "node_modules/vite/bin/vite.js", "--port", str(PORT), "--strictPort"],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
    )
    for _ in range(100):
        try:
            urllib.request.urlopen(f"http://localhost:{PORT}/", timeout=2)
            return server
        except OSError:
            time.sleep(0.1)
    server.terminate()
    sys.exit("The dev server didn't start")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", choices=["chrome", "webkit"])
    parser.add_argument("--url")
    parser.add_argument("--shots")
    args = parser.parse_args()
    if args.shots:
        Path(args.shots).mkdir(parents=True, exist_ok=True)
    server = None if args.url else serve()
    base = args.url or f"http://localhost:{PORT}"
    browsers = [args.browser] if args.browser else ["chrome", "webkit"]
    jobs = [(b, m, base, args.shots) for m in MODES for b in browsers]
    try:
        with ProcessPoolExecutor(4) as pool:
            results = [r for rows in pool.map(run, jobs) for r in rows]
    finally:
        if server:
            server.terminate()
    for name, passed, failed in results:
        print(f"{'FAIL' if failed else 'ok  '} {name}: {passed} passed")
        for line in failed:
            print(f"     {line}")
    sys.exit(any(failed for *_, failed in results))


if __name__ == "__main__":
    main()
