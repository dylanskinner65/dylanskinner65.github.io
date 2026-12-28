# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow==13.0.0", "playwright==1.66.1"]
# ///
"""Checks the Live NHL charts, the writing map and the command palette in real browsers.

    uv run tests/browser/dashboard_charts.py

It builds the site against a made-up API host, serves the build, and answers
every API call from dashboard_fixture.py, so it needs no keys and writes
nothing. It covers completed, overtime, live and scheduled games, links to
plays the feed is missing, forecasts, the shot map, the schedule, calibration,
the homepage map, its search, the lab, the header's menu and the command
palette, in Chrome and WebKit, on desktop, on phones and zoomed.

  --browser chrome     run one browser
  --url URL            use a server for a build with the same API host
  --shots DIR          also save screenshots of the charts and failed checks

README.md, beside this file, covers local setup.
"""

import argparse
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor
from itertools import combinations, product
from pathlib import Path

import dashboard_fixture as fx
from figures import Checks, Hand, launch, ready, report, steady, stopped, workers
from playwright.sync_api import Error, TimeoutError, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PORT = 5655
# The page may fetch these. Everything else outside localhost is blocked.
PUBLIC = ("fonts.googleapis.com", "fonts.gstatic.com")
# Stands in for every team logo, so a run doesn't depend on the NHL's servers.
LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 64"><circle cx="48" cy="32" r="26" fill="#808080"/></svg>'

# name: (viewport width, touch, theme, CSS zoom, reduced motion)
MODES = {
    "desktop": (1280, False, "light", 1, "no-preference"),
    "phone": (390, True, "dark", 1, "reduce"),
    "small-phone": (320, True, "light", 1, "no-preference"),
    "zoom-150": (1280, False, "dark", 1.5, "reduce"),
    "zoom-200": (1280, False, "light", 2, "reduce"),
}
# Stops the date and leaves the timers alone. Playwright's own fixed clock hides
# any error thrown in a timer or an animation frame, which is where the map draws.
FIXED_DATE = """(() => {
  const now = Date.parse('%s');
  window.Date = new Proxy(Date, {
    construct: (Real, args, target) => Reflect.construct(Real, args.length ? args : [now], target),
    apply: (Real) => new Real(now).toString(),
    get: (Real, key) => key === 'now' ? () => now : Reflect.get(Real, key),
  });
})()""" % fx.NOW
PROBABILITY = "WSH and VAN win probability by play"
DAILY = "Daily win probabilities"

# Words in a drawing, measured where they are rendered.
LABELS = """(svg) => {
  const bad = [], frame = svg.getBoundingClientRect();
  const scale = frame.width / svg.viewBox.baseVal.width;
  const boxes = [...svg.querySelectorAll('text')].map((el) => {
    const b = el.getBoundingClientRect(), text = el.textContent;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 12) bad.push(`${text} is ${size}px`);
    if (b.left < frame.left - scale || b.right > frame.right + scale || b.top < frame.top - scale || b.bottom > frame.bottom + scale)
      bad.push(`${text} leaves the drawing`);
    return [text, b.left, b.top, b.right, b.bottom];
  });
  return [boxes, bad];
}"""


class View:
    """One page in one mode, with its checks."""

    def __init__(self, browser, name, base, mode, shots, group):
        self.width, self.touch, theme, self.zoom, motion = MODES[mode]
        self.still = motion == "reduce"
        self.browser, self.mode, self.base, self.shots = name, mode, base, shots
        self.check = Checks(f"{name} {mode} {group}", shots)
        self.size = {"width": self.width, "height": 844}
        self.context = browser.new_context(
            viewport=self.size,
            has_touch=self.touch,
            color_scheme=theme,
            reduced_motion=motion,
            device_scale_factor=2,
        )
        self.context.route("**/*", self.answer)
        self.context.add_init_script(FIXED_DATE)

    def browser_zoom(self):
        """Zoom as the browser's own control does, by shrinking the viewport.

        Columns and the map's camera follow the viewport, which CSS zoom leaves
        alone.
        """
        self.size = {side: round(length / self.zoom) for side, length in self.size.items()}
        self.zoom = 1

    def answer(self, route):
        host = re.match(r"\w+://([^/:]+)", route.request.url)[1]
        if host == fx.HOST:
            return fx.answer(route)
        if host == "assets.nhle.com":
            return route.fulfill(content_type="image/svg+xml", body=LOGO)
        if host == "localhost" or (route.request.method == "GET" and host in PUBLIC):
            return route.continue_()
        route.abort()

    def open(self, url, ready):
        page = self.page = self.check.page = self.context.new_page()
        page.set_default_timeout(10000)
        page.set_viewport_size(self.size)
        self.scripts = []
        page.on("request", lambda r: self.scripts.append(r.url))
        page.on("pageerror", lambda e: self.check.threw(f"{url} threw {e}"))
        page.goto(self.base + url)
        if self.zoom != 1:
            page.evaluate("(z) => { document.getElementById('root').style.zoom = z }", self.zoom)
        ready(page).wait_for()
        steady(page)
        self.settle()
        if self.zoom == 1:
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            self.check(over <= 0, f"{url} is {over}px wider than the screen")
        return page

    def close(self):
        self.check.finish()
        self.page.close()

    def settle(self):
        self.page.evaluate("() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))")

    def shoot(self, target, name):
        if self.shots:
            target.screenshot(path=f"{self.shots}/{name}-{self.mode}-{self.browser}.png")

    def labels(self, drawing, what):
        boxes, bad = drawing.evaluate(LABELS)
        self.check(len(boxes) > 3, f"{what} has {len(boxes)} labels")
        for (a, *p), (b, *q) in combinations(boxes, 2):
            if min(p[2], q[2]) - max(p[0], q[0]) > 1 and min(p[3], q[3]) - max(p[1], q[1]) > 2:
                bad.append(f"{a} covers {b}")
        self.check(not bad, f"{what}: {bad}")


class Chart:
    """A Scrubber on the page, addressed by fractions of its box."""

    def __init__(self, view, name):
        self.view, self.page = view, view.page
        self.el = self.page.get_by_role("slider", name=name, exact=True)

    @property
    def now(self):
        return int(self.el.get_attribute("aria-valuenow"))

    @property
    def url(self):
        return self.page.url.partition("?")[2]

    def at(self, fx_, fy=0.5):
        # Browsers disagree on scrollIntoView units under CSS zoom, so measure.
        box = self.el.bounding_box()
        height = self.page.viewport_size["height"]
        if box["y"] < 60 or box["y"] + box["height"] > height - 20:
            self.page.evaluate("(y) => scrollBy({ top: y, behavior: 'instant' })", box["y"] - 200)
            self.view.settle()
            box = self.el.bounding_box()
        return box["x"] + box["width"] * fx_, box["y"] + box["height"] * fy

    def press(self, key):
        self.el.focus()
        self.el.press(key)
        self.view.settle()

    def shows(self, play, what, query=None):
        """Choosing a play is a navigation, which React may render later."""
        for _ in range(40):
            if self.now == play and (query is None or bool(re.search(query, self.url))):
                return self.view.check(True, what)
            self.page.wait_for_timeout(50)
        self.view.check(False, f"{what}: play {self.now}, not {play}, ?{self.url}")

    def move(self, *point):
        self.page.mouse.move(*point)
        self.view.settle()


def feed(kind):
    """The fixture's plays, as the NHL's own feed names them."""
    return fx.plays(kind)[0]


def same_clock():
    """A goal and the faceoff that follows it on the same second."""
    plays = feed("final")
    for i, (a, b) in enumerate(zip(plays, plays[1:])):
        if a["typeDescKey"] == "goal" and (a["periodDescriptor"], a["timeRemaining"]) == (b["periodDescriptor"], b["timeRemaining"]):
            return i, a["eventId"], b["eventId"]
    raise AssertionError("the fixture has no same-clock events")


def keyboard(view, chart, count):
    for key, play in (
        ("End", count),
        ("ArrowLeft", count - 1),
        ("ArrowDown", count - 2),
        ("Home", 1),
        ("ArrowLeft", 1),
        ("ArrowRight", 2),
        ("ArrowUp", 3),
    ):
        chart.press(key)
        chart.shows(play, f"{key} selects a play", "t=e")
    # Keys can arrive before React has rendered the last one.
    burst = "(e) => ['Home', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft'].forEach((key) => e.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })))"
    for _ in range(2):
        chart.el.evaluate(burst)
        chart.shows(3, "keys in quick succession all count", "t=e")
        chart.press("End")
        chart.shows(count, "End selects the last play after a burst", "t=e")
    ring = chart.el.evaluate("(e) => getComputedStyle(e).outlineStyle")
    view.check(ring != "none", "a focused chart has no ring")
    chart.press("Escape")
    chart.shows(count, "Escape clears the selection", "^(?!.*t=)")


def mouse(view, chart, count):
    check, page = view.check, view.page
    before = chart.url
    chart.move(*chart.at(0.4))
    hovered = chart.now
    check(1 < hovered < count and chart.url == before, f"hover showed {hovered} and ?{chart.url}")
    chart.move(5, 5)
    chart.shows(count, "a preview ends when the pointer leaves")
    page.mouse.click(*chart.at(0.4))
    chart.shows(hovered, "a click selects", "t=e")
    chart.move(*chart.at(0.7))
    check(chart.now > hovered, "hover doesn't preview over a selection")
    chart.move(5, 5)
    chart.shows(hovered, "the selection comes back")
    # Drag, then let go.
    x, y = chart.at(0.3)
    chart.move(x, y)
    page.mouse.down()
    chart.move(x + 60, y)
    chosen = chart.now
    page.mouse.up()
    chart.move(5, 5)
    check(chosen != hovered, "a drag doesn't preview")
    chart.shows(chosen, "a drag keeps its last play")
    chart.press("Escape")
    chart.shows(count, "Escape clears a pressed play")


def touch(view, chart, start):
    """A tap in both browsers. The CDP gestures are Chrome's."""
    check, page = view.check, view.page
    page.touchscreen.tap(*chart.at(0.4))
    page.wait_for_timeout(400)
    tapped = chart.now
    check(tapped != start, "a tap picked nothing")
    if view.browser != "chrome":
        return
    hand = Hand(page)
    before = chart.url
    x, y = chart.at(0.7)
    scroll = page.evaluate("scrollY")
    hand.down(0, x, y)
    hand.move({0: (3, -160)})
    hand.up(0)
    page.wait_for_timeout(150)
    check(page.evaluate("scrollY") > scroll + 60, "a swipe on the chart didn't scroll")
    check(chart.now == tapped and chart.url == before, "a swipe changed the selection")
    x, y = chart.at(0.6)
    hand.down(0, x, y)
    hand.move({0: (3, 0)}, 2)
    check(chart.now == tapped, "a still finger already previews")
    hand.move({0: (50, 4)})
    held = chart.now
    check(held > tapped and chart.url == before, f"a drag showed {held} after {tapped}, ?{chart.url}")
    hand.up(0)
    page.wait_for_timeout(400)
    chart.shows(held, "a drag keeps its last play")
    before = chart.url
    # A second finger can land after a drag has started, and both can lift
    # before the browser makes it a pinch. That isn't a choice either.
    for first_up in (0, 1):
        x, y = chart.at(0.7)
        hand.down(0, x, y)
        hand.move({0: (-50, 3)})
        check(chart.now not in (held, start), f"no preview before the second finger, on {chart.now}")
        hand.down(1, x - 130, y + 20)
        check(chart.now == held, f"a second finger left the preview on {chart.now}, not {held}")
        hand.up(first_up)
        hand.up(1 - first_up)
        page.wait_for_timeout(400)
        check(page.evaluate("visualViewport.scale") == 1, "two still fingers zoomed the page")
        check(chart.now == held and chart.url == before, f"a drag and a second finger selected {chart.now}")
    hand.down(0, *chart.at(0.35))
    hand.down(1, *chart.at(0.65))
    hand.move({0: (-50, 0), 1: (50, 0)})
    scale = page.evaluate("visualViewport.scale")
    hand.up(0)
    hand.up(1)
    view.settle()
    check(scale > 1.1, f"a pinch zoomed the page to {scale:.2f}")
    check(chart.now == held and chart.url == before, "a pinch changed the selection")
    hand.cdp.send("Emulation.setPageScaleFactor", {"pageScaleFactor": 1})
    page.wait_for_timeout(100)


def goal_buttons(view, chart):
    """With the last goal behind it, "Next goal" is off but keeps its focus."""
    check, page = view.check, view.page
    look = lambda button: button.evaluate("""(el) => {
      const s = getComputedStyle(el), muted = document.createElement('i');
      muted.className = 'bg-muted';
      document.body.append(muted);
      const fill = getComputedStyle(muted).backgroundColor;
      muted.remove();
      return {
        size: [parseFloat(s.width), parseFloat(s.height)], border: s.borderColor, opacity: s.opacity,
        fill: s.backgroundColor === fill ? 'muted' : s.backgroundColor, outline: `${s.outlineWidth} ${s.outlineStyle}`,
        // A ring of no width still lists its colour.
        ring: /[1-9][\\d.]*px/.test(s.boxShadow),
      };
    }""")
    clear, before, at = "rgba(0, 0, 0, 0)", page.url, chart.now
    for name, off in (("Previous goal", False), ("Next goal", True)):
        button = page.get_by_role("button", name=name)
        rest = look(button)
        check(min(rest["size"]) >= 44, f"{name} is {rest['size']}px")
        check((button.get_attribute("aria-disabled") == "true") == off, f"{name} is {'on' if off else 'off'}")
        check(float(rest["opacity"]) == (0.5 if off else 1), f"{name} has opacity {rest['opacity']}")
        check(rest["fill"] == clear and not rest["ring"], f"{name} rests with {rest}")
        button.focus()
        focus = look(button)
        check(button.evaluate("(el) => el.matches(':focus-visible')"), f"{name} can't take the focus")
        check(focus["outline"] == "2px solid", f"{name} has a {focus['outline']} focus outline")
        check(not focus["ring"] and focus["border"] == rest["border"], f"{name} has a second focus mark: {focus}")
        if not view.touch:
            button.hover()
            check(look(button)["fill"] == (clear if off else "muted"), f"{name} is {look(button)['fill']} under the pointer")
            page.mouse.move(0, 0)
    page.keyboard.press("Enter")
    page.wait_for_timeout(100)
    check(page.url == before and chart.now == at, "Next goal went somewhere past the last goal")


def probability(view):
    check = view.check
    slider = lambda page: page.get_by_role("slider", name=PROBABILITY)
    for kind in ("final", "overtime", "live"):
        page = view.open(fx.path(kind), slider)
        chart, count = Chart(view, PROBABILITY), len(feed(kind))
        section = page.locator("section", has=chart.el).last
        check(chart.now == count, f"{kind} opens on play {chart.now} of {count}")
        view.labels(chart.el.locator("svg"), kind)
        check(not [u for u in view.scripts if "katex" in u.lower()], f"{kind} loads KaTeX")
        view.shoot(section, f"probability-{kind}")
        goals = chart.el.locator("circle[r='5'], rect[width='10']").count()
        want = sum(p["typeDescKey"] == "goal" for p in feed(kind))
        check(goals == want, f"{kind} marks {goals} of {want} goals")
        if kind == "live":
            # The line stops at the last play, in the middle of the second period.
            line, plot = chart.el.locator("path[stroke-width='3']").first.bounding_box(), chart.el.bounding_box()
            check(line["x"] + line["width"] < plot["x"] + plot["width"] * 0.75, "the live line runs past the last play")
            goal_buttons(view, chart)
        if kind != "final":
            page.get_by_role("button", name="Previous goal").click()
            chart.el.locator("circle[r='9']").wait_for()
            ring = chart.el.locator("circle[r='9']").evaluate("(e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2] }")
            near = chart.el.locator("circle[r='5'], rect[width='10']").evaluate_all(
                "(all, [x, y]) => Math.min(...all.map((e) => { const b = e.getBoundingClientRect(); return Math.hypot(b.x + b.width / 2 - x, b.y + b.height / 2 - y) }))", ring)
            check(near < 1, f"the {kind} cursor is {near:.1f}px from its goal")
            check("goal" in chart.el.get_attribute("aria-valuetext").lower(), "the goal isn't in the value text")
            view.shoot(section, f"probability-{kind}-goal")
            view.close()
            continue
        keyboard(view, chart, count)
        if view.touch:
            touch(view, chart, count)
        else:
            mouse(view, chart, count)
            # A goal answers within 22px, above the plays around it.
            chart.at(0.5)
            box = chart.el.locator("circle[r='5']").first.bounding_box()
            page.mouse.click(box["x"] + box["width"] / 2, box["y"] - 8)
            page.wait_for_timeout(400)
            check("goal" in chart.el.get_attribute("aria-valuetext").lower(), "a click beside a goal missed it")
        view.close()

    index, goal, faceoff = same_clock()
    page = view.open(fx.path("final", f"?t=e{goal}"), slider)
    chart = Chart(view, PROBABILITY)
    check(chart.now == index + 1, f"the link opened play {chart.now}, not {index + 1}")
    view.shoot(page.locator("section", has=chart.el).last, "probability-final-goal")
    chart.press("ArrowRight")
    chart.shows(index + 2, "the keys reach the next play on the same second", f"e{faceoff}")
    chart.press("ArrowLeft")
    chart.shows(index + 1, "the keys return to the goal", f"e{goal}")
    view.close()


def forecasts(view):
    check = view.check
    page = view.open(fx.path("scheduled"), lambda p: p.get_by_role("slider", name=DAILY))
    chart, region = Chart(view, DAILY), page.get_by_role("region", name="Daily forecast")
    count = int(chart.el.get_attribute("aria-valuemax"))
    view.labels(chart.el.locator("svg"), "week")
    view.shoot(region, "forecast-week")
    # The time, the model and the change follow the selected forecast.
    said = lambda: re.sub(r"\s+", " ", region.inner_text())
    old, new = "example", fx.UNSCORED
    check("Dec 8, 2026, 7:00 AM ET" in said() and "since Dec 7" in said(), f"the latest forecast says {said()}")
    check(chart.el.locator("svg text", has_text="New model").count() == 1, "the chart doesn't mark one new model")
    # Reading through the forecasts must not move the chart under the pointer.
    top = lambda: round(chart.el.bounding_box()["y"] - region.bounding_box()["y"])
    level = top()
    key = region.get_by_role("list", name="Track record by model").locator("code").all_inner_texts()
    check(key == [old, new], f"the key names {key}")
    check(not [u for u in view.scripts if fx.HOST in u and "performance" in u], "the game page loads every model's scores")
    follow_preview(view, chart, region)
    chart.press("ArrowLeft")
    check("Starting point new model" in said(), f"the first forecast by a new model says {said()}")
    check(top() == level, f"the chart moves by {top() - level}px at a new model")
    check(f"new model {new}" in chart.el.get_attribute("aria-valuetext"), "the slider doesn't say the model is new")
    chart.press("ArrowLeft")
    check("Dec 6, 2026, 7:00 AM ET" in said() and "since Dec 2" in said(), f"the last forecast by the old model says {said()}")
    chart.press("Home")
    check(chart.now == 1, "Home didn't go to the first forecast")
    chart.press("ArrowRight")
    check(chart.now == 2, "the right arrow didn't go to the next forecast")
    here = page.url
    chart.press("Escape")
    check(chart.now == count and page.url == here, "Escape didn't return to the latest, or left the game")
    if view.touch:
        touch(view, chart, count)
    else:
        chart.move(*chart.at(0.1))
        check(chart.now == 1, "hover doesn't preview a forecast")
        page.mouse.click(*chart.at(0.1))
        chart.move(5, 5)
        check(chart.now == count, "a mouse pinned a forecast")
    page.get_by_role("button", name="Show all daily forecasts").click()
    view.settle()
    everything = int(chart.el.get_attribute("aria-valuemax"))
    check(everything > count and chart.now == everything, f"showing all gives {chart.now} of {everything}")
    view.labels(chart.el.locator("svg"), "all forecasts")
    chart.press("ArrowLeft")
    view.shoot(region, "forecast-all")
    marks = [t for t in chart.el.locator("svg text").all_text_contents() if t.startswith("New")]
    check(marks == ["New start time", "New model"], f"the chart marks {marks}")
    level = top()
    chart.press("Home")
    for _ in range(2):
        chart.press("ArrowRight")
    check("Starting point new start time" in said(), f"the first forecast after a reschedule says {said()}")
    check("new start time" in chart.el.get_attribute("aria-valuetext"), "the slider doesn't say the start changed")
    check(top() == level, f"the chart moves by {top() - level}px at a reschedule")
    view.shoot(region, "forecast-reschedule")
    chart.press("Home")
    check(top() == level, f"the chart moves by {top() - level}px without a version")
    check("No comparison" in said() and "Model version not recorded" in said(), f"a forecast with no version says {said()}")
    track_record(view, chart, region)
    view.close()


def links(region):
    """Where each model link is, and where it goes."""
    return region.get_by_role("link").evaluate_all("(all) => all.map((a) => [a.textContent, a.href, a.getBoundingClientRect().x, a.getBoundingClientRect().y + scrollY])")


def follow_preview(view, chart, region):
    """A mouse only previews, so no link may follow it to another model."""
    if view.touch:
        return
    check, page = view.check, view.page
    x, y = chart.at(0.67)
    before = links(region)
    chart.move(x, y)
    preview = chart.el.get_attribute("aria-valuetext")
    check("Dec 6" in preview and "model example," in preview + ",", f"hovering the last forecast by the old model shows {preview}")
    check(links(region) == before, f"a preview changes the links from {before} to {links(region)}")
    # Go to its model's link as a hand would, leaving the chart on the way.
    link = region.get_by_role("link", name="example track record", exact=True)
    box = link.bounding_box()
    page.mouse.move(box["x"] + 5, box["y"] + box["height"] / 2, steps=12)
    view.settle()
    check("Dec 8" in chart.el.get_attribute("aria-valuetext"), "a mouse pinned a forecast")
    check(links(region) == before, "leaving the chart changes the links")
    page.mouse.down()
    page.mouse.up()
    page.wait_for_url("**/live-nhl/performance?*")
    chosen = page.get_by_label("Forecast model version")
    chosen.wait_for()
    check(chosen.input_value() == "example", f"a click after hovering example opened {chosen.input_value()}")
    page.go_back()
    chart.el.wait_for()
    view.settle()


def track_record(view, chart, region):
    """Each model's link leads to its own scores, or says there are none."""
    check, page = view.check, view.page
    names = [text for text, *_ in links(region)]
    check(names == ["example track record", f"{fx.UNSCORED} track record"], f"the links are {names}")
    for version, scored in (("example", True), (fx.UNSCORED, False)):
        link = region.get_by_role("link", name=f"{version} track record", exact=True)
        link.tap() if view.touch else link.click()
        page.wait_for_url("**/live-nhl/performance?*")
        report = page.get_by_role("region", name="Accuracy as game day approaches")
        chosen = report.get_by_label("Forecast model version")
        chosen.wait_for()
        view.settle()
        check(chosen.input_value() == version, f"the report shows {chosen.input_value()}, not {version}")
        check(report.get_by_role("table").count() == (2 if scored else 0), f"{version} has {report.get_by_role('table').count()} tables")
        empty = report.get_by_text(f"This report has no results for {version}")
        check(empty.count() == (not scored), f"the report is wrong about whether it has {version}")
        top = page.get_by_text("No checkpoint results for this version")
        check(top.count() == (not scored), f"the checkpoints are wrong about whether they have {version}")
        there = report.evaluate("(e) => [e.getBoundingClientRect().top, e.contains(document.activeElement)]")
        check(0 <= there[0] < page.viewport_size["height"] / 2 and there[1], f"the link leaves the report at {there}")
        view.shoot(report, f"track-record-{'scored' if scored else 'unscored'}")
        page.go_back()
        chart.el.wait_for()
        view.settle()


def versions(view):
    """Each report answers for itself, and the address keeps the choice."""
    check, only = view.check, fx.CHECKPOINTS_ONLY
    view.browser_zoom()
    start = f"/live-nhl/performance?version={only}&forecast_version={only}&checkpoint=closing"
    page = view.open(f"{start}#before-puck-drop", lambda p: p.get_by_label("Forecast model version"))
    report = page.get_by_role("region", name="Accuracy as game day approaches")
    chosen, checkpoint = report.get_by_label("Forecast model version"), page.locator("label", has_text="Checkpoint").locator("select").first
    tables = lambda: [page.get_by_role("table").count() > report.get_by_role("table").count(), report.get_by_role("table").count() > 0]

    def shows(version, scored, what):
        page.wait_for_function("(v) => new URLSearchParams(location.search).get('forecast_version') === v", arg=version)
        chosen.wait_for()
        view.settle()
        check(chosen.input_value() == version, f"{what} shows {chosen.input_value()}, not {version}")
        check(tables() == [True, scored], f"{what} has tables {tables()}")
        check(report.get_by_text(f"This report has no results for {version}").count() == (not scored), f"{what} is wrong about {version}")
        check(f"version={only}&" in page.url and "checkpoint=closing" in page.url and page.url.endswith("#before-puck-drop"), f"{what} leaves {page.url}")
        check(checkpoint.input_value() == "closing", f"{what} changes the checkpoint to {checkpoint.input_value()}")

    shows(only, False, "the link")
    check(page.get_by_text("No checkpoint results").count() == 0, "the checkpoints deny the scores they have")
    view.shoot(report, "versions-checkpoints-only")
    chosen.focus()
    chosen.select_option("example")
    shows("example", True, "a choice")
    check(chosen.evaluate("(e) => e === document.activeElement"), "a choice loses the focus")
    chosen.select_option(fx.DAILY_ONLY)
    shows(fx.DAILY_ONLY, True, "a second choice")
    page.reload()
    shows(fx.DAILY_ONLY, True, "a reload")
    page.go_back()
    shows("example", True, "Back")
    page.go_back()
    shows(only, False, "Back again")
    page.go_forward()
    shows("example", True, "Forward")
    view.close()

    # The other way round.
    page = view.open(f"/live-nhl/performance?version={fx.DAILY_ONLY}&forecast_version={fx.DAILY_ONLY}", lambda p: p.get_by_label("Forecast model version"))
    empty = page.get_by_text(f"This report has no published results for {fx.DAILY_ONLY}")
    check(empty.count() == 1, "the checkpoint report doesn't name the version it lacks")
    report = page.get_by_role("region", name="Accuracy as game day approaches")
    check(report.get_by_role("table").count() > 0 and report.get_by_text("no results").count() == 0, "the game-day report denies the scores it has")
    if view.shots:
        page.screenshot(path=f"{view.shots}/versions-daily-only-{view.mode}-{view.browser}.png")
    view.close()


def shots(view):
    check = view.check
    page = view.open(fx.path("final", "?view=shots"), lambda p: p.get_by_role("region", name="Shot map"))
    region = page.get_by_role("region", name="Shot map")
    key = lambda: re.findall("Goal|Saved|Missed|Blocked", region.locator("figcaption").inner_text())
    check(key() == ["Goal", "Saved"], f"the key is {key()}")
    page.get_by_label("Outcome").select_option("All attempts")
    view.settle()
    check(key() == ["Goal", "Saved", "Missed", "Blocked"], f"the key for all attempts is {key()}")
    mark = region.locator("figure svg[role=img] g[transform] > title").first.locator("..")
    name = mark.locator("title").text_content()
    mark.scroll_into_view_if_needed()
    box = mark.bounding_box()
    where = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    page.touchscreen.tap(*where) if view.touch else page.mouse.click(*where)
    page.wait_for_timeout(400)
    check("t=e" in page.url, f"pressing {name} selected nothing")
    view.shoot(region, "shot-map")
    view.close()


def schedule(view):
    """Opening a game from the schedule, and Back."""
    check, game = view.check, fx.GAMES["shootout"]
    card = lambda p: p.locator(f"[data-game-id='{game}']")
    page = view.open("/live-nhl/2026-12-06", card)
    card(page).scroll_into_view_if_needed()
    view.settle()
    start, y = page.url, page.evaluate("scrollY")
    card(page).tap() if view.touch else card(page).click()
    page.wait_for_url(f"**/live-nhl/game/{game}/**")
    page.get_by_role("slider", name=PROBABILITY).wait_for()
    page.go_back()
    page.wait_for_url(start)
    card(page).wait_for()
    view.settle()
    check(card(page).is_visible(), "Back lost the schedule")
    # A phone shows the schedule or the game, so Back finds the card again.
    if view.touch:
        now = page.evaluate("[document.activeElement.dataset.gameId, scrollY]")
        check(now[0] == game, f"Back has focus on game {now[0]}, not {game}")
        check(abs(now[1] - y) <= 2, f"Back is at {now[1]}, not {y}")
    view.close()


def performance(view):
    check = view.check
    view.browser_zoom()
    page = view.open("/live-nhl/performance", lambda p: p.locator("figure svg[role=img]").first)
    figure = page.locator("figure", has=page.locator("svg[role=img]")).first
    drawing = figure.locator("svg[role=img]")
    view.labels(drawing, "calibration")
    label = drawing.get_attribute("aria-label")
    ranges = int(re.search(r"in (\d+) range", label)[1])
    dots = drawing.locator("circle")
    check(dots.count() == ranges > 5, f"{dots.count()} dots for {ranges} ranges")
    limited = page.locator("details", has_text="Calibration data").first.locator("tbody").evaluate("(e) => e.textContent.split('Limited').length - 1")
    rings = drawing.locator("circle[fill='var(--background)']").count()
    check(rings == limited > 0, f"{rings} rings for {limited} limited ranges")
    for words in ("30 or more games", "Under 30", "Forecast matches win rate"):
        check(figure.get_by_text(words).is_visible(), f"the key doesn't say {words}")
    check(not [u for u in view.scripts if "katex" in u.lower()], "the performance page loads KaTeX")
    # Percentages place each accuracy bar in its cell.
    off = page.locator("table svg").evaluate_all("""(all) => all.filter((svg) => {
      const text = parseFloat(svg.closest('td').textContent), box = svg.getBoundingClientRect();
      const dot = svg.querySelector('circle, rect').getBoundingClientRect();
      return Math.abs(dot.x + dot.width / 2 - box.x - box.width * text / 100) > 1;
    }).length""")
    check(off == 0, f"{off} accuracy marks are off their value")
    view.shoot(figure, "calibration")
    view.shoot(page.locator("section", has=page.get_by_role("heading", name="Forecast comparison")).last, "comparison")
    view.close()


def maps(view):
    check = view.check
    view.browser_zoom()
    for url, action in (("/", "pan-y pinch-zoom"), ("/lab/latent", "pan-y")):
        page = view.open(url, lambda p: p.locator("canvas").first)
        canvas = page.locator("canvas").first
        page.wait_for_timeout(600)
        got = canvas.evaluate("(e) => e.style.touchAction")
        check(got == action, f"touch-action on {url} is {got}")
        dots = page.locator("main button span.rounded-full[style*=background]")
        check(dots.count() == 7, f"{url} has {dots.count()} topic colours")
        if view.shots:
            page.screenshot(path=f"{view.shots}/{'home' if url == '/' else 'lab'}-{view.mode}-{view.browser}.png")
        box = canvas.bounding_box()
        middle = box["x"] + box["width"] / 2, min(box["y"] + box["height"] / 2, 700)
        if view.touch and view.browser == "chrome":
            hand = Hand(page)
            hand.down(0, *middle)
            hand.move({0: (2, -150)})
            hand.up(0)
            page.wait_for_timeout(150)
            check(page.evaluate("scrollY") > 60, f"a swipe on the map doesn't scroll {url}")
            page.evaluate("scrollTo({ top: 0, behavior: 'instant' })")
            view.settle()
            hand.down(0, middle[0] - 40, middle[1])
            hand.down(1, middle[0] + 40, middle[1])
            hand.move({0: (-60, 0), 1: (60, 0)})
            scale = page.evaluate("visualViewport.scale")
            hand.up(0)
            hand.up(1)
            # In the lab, two fingers zoom the map.
            check((scale > 1.1) == (url == "/"), f"a pinch zoomed {url} to {scale:.2f}")
            hand.cdp.send("Emulation.setPageScaleFactor", {"pageScaleFactor": 1})
            page.wait_for_timeout(100)
        check(page.get_by_label("Close this section").count() == 0, f"a gesture opened a section on {url}")
        topic = page.locator("main button", has=page.locator("span.rounded-full[style*=background]")).first
        for on in ("true", "false"):
            topic.focus()
            page.keyboard.press("Enter")
            page.wait_for_timeout(100)
            state = topic.get_attribute("aria-pressed") or topic.get_attribute("aria-checked")
            check(state == on, f"the topic key on {url} is {state}, not {on}")
        page.wait_for_timeout(600)
        # A dot opens its section, or its post beside the desktop homepage. The
        # map is a canvas, so try a small grid.
        canvas.scroll_into_view_if_needed()
        box, start, opened = canvas.bounding_box(), page.url, False
        middle = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        for dx, dy in product(range(-80, 81, 20), range(-60, 61, 20)):
            x, y = middle[0] + dx, middle[1] + dy
            page.touchscreen.tap(x, y) if view.touch else page.mouse.click(x, y)
            page.wait_for_timeout(30)
            if opened := page.url != start or page.get_by_label("Close this section").count() > 0:
                break
        check(opened, f"no dot on {url} opened")
        view.close()


# Adds up movement that no key or click caused, as Chrome reports it.
SHIFTS = """() => {
  window.shifted = 0;
  new PerformanceObserver((list) => list.getEntries().forEach((e) => { if (!e.hadRecentInput) window.shifted += e.value }))
    .observe({ type: 'layout-shift' });
}"""


def map_search(view):
    """The map's search box, with its 4 MB model held back, let through or lost."""
    check = view.check
    view.browser_zoom()
    held, lost = [], False
    view.context.route("**/latent/search-model.bin", lambda r: r.abort() if lost else held.append(r))

    def start(url):
        held.clear()
        page = view.open(url, lambda p: p.get_by_label("Search the map"))
        page.locator("canvas").first.wait_for()
        rows = page.locator("main a[data-slot=item]" if url == "/" else "aside li button")
        return page, page.get_by_label("Search the map"), rows

    def model_requests():
        return [u for u in view.scripts if "/latent/search-" in u]

    def there(page, target, what):
        try:
            page.wait_for_url(f"**{target}")
        except Error:
            pass
        check(page.url.endswith(target), f"{what} went to {page.url}, not {target}")
        page.locator(".prose p").first.wait_for()
        _, _, section = target.partition("#")
        if not section:
            page.wait_for_timeout(300)
            check(page.evaluate("scrollY") == 0, f"{what} opened a post {page.evaluate('scrollY')}px down")
            return
        # A figure that loads above the heading moves it, until the page catches up.
        try:
            page.wait_for_function(
                """(id) => {
                  const e = document.activeElement, box = e.getBoundingClientRect();
                  return e.id === id && box.top >= 0 && box.bottom <= innerHeight;
                }""",
                arg=section,
            )
        except Error:
            pass
        page.wait_for_timeout(1000)
        seen = page.evaluate(
            """() => {
              const e = document.activeElement, box = e.getBoundingClientRect();
              return { id: e.id, tag: e.tagName, on: box.width > 0 && box.top >= 0 && box.bottom <= innerHeight };
            }"""
        )
        check(seen["id"] == section and seen["tag"] in ("H1", "H2", "H3", "H4"), f"{what} focused {seen}, not the heading {section}")
        check(seen["on"], f"{what} left the heading {section} off the screen")

    page, field, rows = start("/")
    if not view.touch:
        field.hover()
    field.focus()
    page.wait_for_timeout(300)
    check(not model_requests(), f"the search model loaded before any typing: {model_requests()}")

    # Titles answer while the model is on its way, and stay put when it lands.
    chips = page.get_by_label("Highlight a topic")
    results = page.locator("main [data-slot=card]", has=page.locator("a[data-slot=item]")).first
    field.press_sequentially("regression")
    results.wait_for()
    check("Linear Regression" in rows.first.inner_text(), f"the first title is {rows.first.inner_text()!r}")
    check(len(model_requests()) == 3, f"typing asked for {model_requests()}")
    before = results.locator("a").count()
    row = results.locator("a").first
    row.focus()
    page.wait_for_timeout(700)
    page.evaluate(SHIFTS)
    view.shoot(page, "search-titles")
    places = [e.bounding_box() for e in (field, chips, results, row)]
    for route in held:
        route.continue_()
    page.wait_for_function("(n) => document.querySelectorAll('main [data-slot=card] a[data-slot=item]').length > n", arg=before)
    view.settle()
    page.wait_for_timeout(200)
    check(places == [e.bounding_box() for e in (field, chips, results, row)], "results from the model moved the search")
    check(row.evaluate("(e) => e === document.activeElement"), "results from the model took the focus off a title")
    check("Linear Regression" in row.inner_text(), "results from the model replaced the first title")
    check(results.locator("a").count() == 6, f"the model left {results.locator('a').count()} results")
    if view.browser == "chrome":
        check(page.evaluate("shifted") < 0.01, f"results from the model shifted the page by {page.evaluate('shifted')}")
    view.shoot(page, "search-ready")
    field.fill("zzqxv")
    page.get_by_text("nothing close").wait_for()
    view.shoot(page, "search-none")
    check(results.count() == 0, "nonsense has results")
    field.fill("knots")
    top = rows.first.get_attribute("href")
    field.press("Enter")
    there(page, top, "Enter on a ready search")
    view.close()

    # Enter opens the row on the screen without waiting for the model.
    page, field, rows = start("/")
    field.press_sequentially("regression")
    field.press("Enter")
    there(page, "/blog/linear-regression#section-what-is-regression", "Enter while the model loads")
    view.close()

    # With no title to open, Enter waits, unless the words change.
    page, field, rows = start("/")
    field.press_sequentially("bellman equation value functio")
    field.press("Enter")
    page.get_by_text("opening the best match").wait_for()
    field.press_sequentially("n")
    page.get_by_text("loading model").wait_for()
    field.press("Enter")
    for route in held:
        route.continue_()
    there(page, "/blog/mdp-bo#section-the-bellman-equation", "Enter before there was a match")
    view.close()

    # A short name opens the same post now as it will once the model is here.
    for late in (False, True):
        page, field, rows = start("/")
        field.press_sequentially("RL")
        rows.first.wait_for()
        if late:
            for route in held:
                route.continue_()
            page.wait_for_function("document.querySelectorAll('main [data-slot=card] a[data-slot=item]').length === 6")
        field.press("Enter")
        there(page, "/blog/mdp-bo#section-what-is-reinforcement-learning", f"Enter on RL {'after' if late else 'before'} the model")
        view.close()

    lost = True
    page, field, rows = start("/")
    field.press_sequentially("how does xgboost work")
    page.get_by_text("title matches only").wait_for()
    check("XGBoost" in rows.first.inner_text(), f"without the model the first title is {rows.first.inner_text()!r}")
    view.shoot(page, "search-lost")
    field.press("Enter")
    there(page, "/blog/xgboost", "Enter without the model")
    view.close()

    # A result that names a section opens there, and a post's own title opens the
    # post at its start, whether the model is on its way, here or lost.
    named = (
        ("The Process", "§ The Process", "/blog/prime-spiral#section-the-process"),
        ("Linear Regression", None, "/blog/linear-regression"),
    )
    for state in ("loading", "ready", "lost"):
        lost = state == "lost"
        for words, label, target in named:
            for how in ("Enter", "a click"):
                page, field, rows = start("/")
                field.press_sequentially(words)
                rows.first.wait_for()
                if state == "ready":
                    for route in held:
                        route.continue_()
                    page.wait_for_function("document.querySelectorAll('main [data-slot=card] a[data-slot=item]').length === 6")
                elif lost:
                    page.get_by_text("title matches only").wait_for()
                what = f"{how} on {words!r} with the model {state}"
                text = " ".join(rows.first.inner_text().split())
                check(label in text if label else "§" not in text, f"{what}: the first row says {text!r}")
                if how == "Enter":
                    field.press("Enter")
                elif view.touch:
                    rows.first.tap()
                else:
                    rows.first.click()
                there(page, target, what)
                view.close()

    lost = False
    # In the lab, Enter and the preview's link agree on where a result leads.
    read = "aside article a"
    for words, label, target in named:
        for how in ("Enter", "the preview"):
            page, field, rows = start("/lab/latent")
            field.press_sequentially(words)
            rows.first.wait_for()
            what = f"{how} on {words!r} in the lab"
            text = rows.first.inner_text()
            check(("The Process" in text) if label else ("Introduction" not in text), f"{what}: the first row says {text!r}")
            if how == "Enter":
                field.press("Enter")
            else:
                rows.first.click()
                page.locator(read).wait_for()
                check(re.search(r"/lab/latent\?section=[^&]+$", page.url), f"{what} went to {page.url}")
                check(page.locator("aside article").evaluate("(e) => e === document.activeElement"), f"{what} isn't focused")
                check(page.locator("aside article").get_by_text("§").count() == (1 if label else 0), f"{what} names the wrong place")
                page.locator(read).click()
            there(page, target, what)
            view.close()

    # Choosing that same section in the index, or a neighbour, opens the section
    # even after a result that led to the start of the post.
    page, field, rows = start("/lab/latent")
    field.press_sequentially("Linear Regression")
    rows.first.wait_for()
    rows.first.click()
    neighbour = page.locator("aside section li button").first
    name = neighbour.locator("span.block").last.inner_text()
    neighbour.click()
    page.wait_for_function("(old) => !document.querySelector('aside article h2').textContent.includes(old)", arg="Linear Regression")
    href = page.locator(read).get_attribute("href")
    check(("#section-" in href) == ("·" in name), f"the neighbour {name!r} leads to {href}")
    page.get_by_label("Close this section").click()
    field.fill("")
    page.locator("aside [data-slot=accordion-trigger]", has_text=re.compile("^Linear Regression$")).click()
    page.locator("aside [data-slot=accordion-content] button", has_text="Introduction").first.click()
    page.locator(read).click()
    there(page, "/blog/linear-regression#section-introduction", "a section chosen in the lab's index")
    view.close()


    page, field, rows = start("/lab/latent")
    field.press_sequentially("regression")
    rows.first.wait_for()
    check("Linear Regression" in rows.first.inner_text(), f"the lab's first title is {rows.first.inner_text()!r}")
    before = rows.count()
    view.shoot(page, "lab-titles")
    rows.first.focus()
    for route in held:
        route.continue_()
    page.wait_for_function("(n) => document.querySelectorAll('aside li button').length > n", arg=before)
    check(rows.first.evaluate("(e) => e === document.activeElement"), "in the lab, the model took the focus off a title")
    check(rows.count() == 6, f"the lab has {rows.count()} results")
    view.shoot(page, "lab-ready")
    view.close()

    # Reading the lab's index is a newer choice than a search still loading, so
    # late results must not take the index, the section or the focus away.
    late = "bellman equation value function"
    for keyboard in (False, True):
        page, field, rows = start("/lab/latent")
        field.press_sequentially(late)
        field.press("Enter")
        page.get_by_text("opening the best match").wait_for()
        title = page.locator("aside [data-slot=accordion-trigger]").first

        def use(target):
            if keyboard:
                target.focus()
                page.keyboard.press("Enter")
            else:
                # On the words, not beside them. Safari drops a click when the
                # text under it is replaced before the button comes up.
                target.click(position={"x": 12, "y": 18})

        use(title)
        check(field.input_value() == "", "opening a title in the lab left the search waiting")
        section = page.locator("aside [data-slot=accordion-content] button").first
        use(section)
        close = page.get_by_label("Close this section")
        close.wait_for()
        for route in held:
            route.continue_()
        page.wait_for_timeout(1500)
        check(re.search(r"/lab/latent\?section=[^&]+$", page.url), f"a search given up went to {page.url}")
        check(close.is_visible(), "late results closed the section")
        check(page.locator("aside article").evaluate("(e) => e === document.activeElement"), "late results took the focus off the section")
        close.click()
        check(title.get_attribute("aria-expanded") == "true", "closing the section folded its title")
        check(section.evaluate("(e) => e === document.activeElement"), "closing the section lost its place in the index")
        # The model did arrive, and still answers the next search.
        field.fill(late)
        page.get_by_text("Closest to").wait_for()
        check(rows.count() == 6, f"the next lab search has {rows.count()} results")
        view.close()

    # Only passing through the index is not a choice. The results take its
    # place, and the focus goes to the first of them.
    for words, fails in ((late, False), ("how does xgboost work", True)):
        page, field, rows = start("/lab/latent")
        field.press_sequentially(words)
        page.locator("aside [data-slot=accordion-trigger]").first.focus()
        for route in held:
            route.abort() if fails else route.continue_()
        page.get_by_text("Closest to").wait_for()
        what = f"{'title matches' if fails else 'results'} that replaced the index"
        check(field.input_value() == words, f"{what} cleared the search")
        check(rows.first.evaluate("(e) => e === document.activeElement"), f"{what} dropped the focus")
        view.close()

    def arrive(fails=False, wait=600):
        """Lets the model through, or loses it, and gives the page time to use it."""
        for _ in range(250):
            if held:
                break
            page.wait_for_timeout(20)
        with page.expect_event("requestfailed" if fails else "requestfinished", lambda r: "search-model.bin" in r.url):
            for route in held:
                route.abort() if fails else route.continue_()
        page.wait_for_timeout(wait)

    # Enter waits for whatever the search settles on, even without the model.
    words = "how does xgboost work"
    for url in ("/", "/lab/latent"):
        page, field, rows = start(url)
        field.press_sequentially(words)
        field.press("Enter")
        page.get_by_text("opening the best match").wait_for()
        arrive(fails=True)
        there(page, "/blog/xgboost", f"Enter on {url} before the model failed")
        view.close()
    # Changing the words, clearing them or leaving the box takes that Enter back.
    for how, cancel in (
        ("typing", lambda: field.press_sequentially("s")),
        ("Escape", lambda: field.press("Escape")),
        ("leaving", lambda: field.blur()),
    ):
        page, field, rows = start("/")
        before = page.url
        field.press_sequentially(words)
        field.press("Enter")
        page.get_by_text("opening the best match").wait_for()
        cancel()
        page.get_by_text("opening the best match").wait_for(state="detached")
        arrive(fails=True)
        check(page.url == before, f"{how} didn't take Enter back, which went to {page.url}")
        if how != "Escape":
            page.get_by_text("title matches only").wait_for()
            check("XGBoost" in rows.first.inner_text(), f"{how} left {rows.first.inner_text()!r} first")
        view.close()

    # The model can land, or fail, between a press on the index and its release.
    # The press still does what it would have done, and the focus follows it.
    closest = lambda: page.get_by_text("Closest to")

    def pressing(part, words):
        """The lab with a search waiting, and where to press on part of its index."""
        page, field, rows = start("/lab/latent")
        title = page.locator("aside [data-slot=accordion-trigger]").first
        section = page.locator("aside [data-slot=accordion-content] button").first
        if part == "section":
            title.click()
            section.wait_for()
            page.wait_for_timeout(400)
        # All at once. Half of these words would match a title and hide the index.
        field.fill(words)
        field.press("Enter")
        page.get_by_text("opening the best match").wait_for()
        target = section if part == "section" else title
        target.scroll_into_view_if_needed()
        view.settle()
        box = target.bounding_box()
        return page, field, rows, title, target, (box["x"] + 12, box["y"] + 18)

    for part in ("title", "section"):
        for how in ("mouse", "Space"):
            for fails in (False, True):
                page, field, rows, title, target, spot = pressing(part, words if fails else late)
                what = f"{how} held on a {part} while the model {'failed' if fails else 'arrived'}"
                if how == "mouse":
                    page.mouse.move(*spot)
                    page.mouse.down()
                else:
                    target.focus()
                    page.keyboard.down("Space")
                arrive(fails)
                check(target.is_visible() and closest().count() == 0, f"{what}: results replaced the index")
                page.mouse.up() if how == "mouse" else page.keyboard.up("Space")
                if part == "section":
                    page.get_by_label("Close this section").wait_for()
                    check(page.locator("aside article").evaluate("(e) => e === document.activeElement"), f"{what}: the section has no focus")
                    page.wait_for_timeout(500)
                    page.get_by_label("Close this section").click()
                else:
                    page.wait_for_timeout(500)
                check(target.evaluate("(e) => e === document.activeElement"), f"{what}: the {part} lost the focus")
                check(title.get_attribute("aria-expanded") == "true", f"{what}: the title is folded")
                check(field.input_value() == "" and closest().count() == 0, f"{what}: the search came back")
                check(page.url.endswith("/lab/latent"), f"{what} went to {page.url}")
                view.close()

    # A press that never becomes a click chooses nothing, so the search goes on.
    ends = ["dragged off", "canceled", "right button"]
    if view.touch and view.browser == "chrome":
        ends.append("scrolled")
    for end in ends:
        page, field, rows, title, target, spot = pressing("title", late)
        # So that the Enter still waiting doesn't open a post.
        field.blur()
        if end == "dragged off":
            page.mouse.move(*spot)
            page.mouse.down()
            arrive()
            check(closest().count() == 0, "results replaced the index under a press")
            page.mouse.move(1, 1)
            page.mouse.up()
        elif end == "canceled":
            pointer = {"pointerId": 7, "isPrimary": True, "button": 0, "bubbles": True}
            target.dispatch_event("pointerdown", pointer)
            arrive()
            check(closest().count() == 0, "results replaced the index under a finger")
            target.dispatch_event("pointercancel", pointer)
        elif end == "right button":
            page.mouse.move(*spot)
            page.mouse.down(button="right")
            arrive()
        else:
            hand = Hand(page)
            hand.down(0, *spot)
            hand.move({0: (0, -120)})
            arrive()
        closest().wait_for()
        check(field.input_value() == late, f"a press that was {end} cleared the search")
        check(rows.count() == 6, f"a press that was {end} left {rows.count()} results")
        if end == "right button":
            page.mouse.up(button="right")
        elif end == "scrolled":
            hand.up(0)
        page.wait_for_timeout(400)
        check(page.url.endswith("/lab/latent"), f"a press that was {end} went to {page.url}")
        check(closest().count() == 1 and page.get_by_label("Close this section").count() == 0, f"a press that was {end} chose something")
        view.close()

    # The same with a real finger, while the box still has the focus and Enter
    # still waits. Nothing here blurs the box, because a finger that scrolls
    # doesn't either.
    if not view.touch or view.browser != "chrome":
        return
    on_screen = "(e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.bottom > 0 && b.top < innerHeight }"
    # Shorter than the half second that makes a touch a long press.
    brief = 150

    for part in ("title", "section"):
        for fails in (False, True):
            page, field, rows, title, target, spot = pressing(part, words if fails else late)
            what = f"a finger held on a {part} while the model {'failed' if fails else 'arrived'}"
            name = title.inner_text()
            hand = Hand(page)
            began = page.evaluate("performance.now()")
            hand.down(0, *spot)
            arrive(fails, brief)
            check(target.is_visible() and closest().count() == 0, f"{what}: results replaced the index")
            hand.up(0)
            what += f" ({page.evaluate('performance.now()') - began:.0f} ms)"
            if part == "section":
                article = page.locator("aside article")
                article.wait_for()
                check(article.get_attribute("aria-label").startswith(name), f"{what}: opened {article.get_attribute('aria-label')!r}, not {name!r}")
                check(article.evaluate("(e) => e === document.activeElement"), f"{what}: the section has no focus")
                page.wait_for_timeout(1000)
                check(article.evaluate(on_screen), f"{what}: the section is off the screen")
                page.get_by_label("Close this section").tap()
            else:
                page.wait_for_timeout(500)
            check(title.get_attribute("aria-expanded") == "true", f"{what}: the title is folded")
            check(target.evaluate("(e) => e === document.activeElement"), f"{what}: the {part} lost the focus")
            check(target.evaluate(on_screen), f"{what}: the {part} is off the screen")
            check(field.input_value() == "" and closest().count() == 0, f"{what}: the search came back")
            check(page.url.endswith("/lab/latent"), f"{what} went to {page.url}")
            view.close()

    # Touching the index is a newer choice than that Enter, even when the touch
    # turns into a scroll or is taken away. It mustn't open a post, but the
    # search is still there and shows its results.
    for how in ("scroll, then the model", "the model, then a scroll", "the model, then a cancel"):
        page, field, rows, title, target, spot = pressing("title", late)
        hand = Hand(page)
        top = page.evaluate("scrollY")
        hand.down(0, *spot)
        if how == "scroll, then the model":
            hand.move({0: (0, -120)})
            check(page.evaluate("scrollY") > top, f"{how}: the finger didn't scroll the page")
            arrive()
        else:
            arrive(wait=brief)
            check(closest().count() == 0 and page.url.endswith("/lab/latent"), f"{how}: the page changed under a finger")
            if how == "the model, then a scroll":
                hand.move({0: (0, -120)})
            else:
                hand.cdp.send("Input.dispatchTouchEvent", {"type": "touchCancel", "touchPoints": []})
        if how != "the model, then a cancel":
            hand.up(0)
        page.wait_for_timeout(1000)
        stayed = page.url.endswith("/lab/latent")
        check(stayed, f"{how}: the waiting Enter went to {page.url}")
        if stayed:
            closest().wait_for()
            check(field.input_value() == late, f"{how}: the search is {field.input_value()!r}")
            check(rows.count() == 6, f"{how}: the search has {rows.count()} results")
            check(page.get_by_label("Close this section").count() == 0, f"{how}: a section opened")
        view.close()


def moments(view):
    """A link to a play the feed doesn't have never opens another play."""
    check = view.check
    view.context.add_init_script("window.shared = []; Object.defineProperty(navigator, 'share', { value: async ({ url }) => shared.push(url) })")
    slider = lambda p: p.get_by_role("slider", name=PROBABILITY)
    button = lambda name: view.page.get_by_role("button", name=name, exact=True)
    query = lambda: dict(part.split("=") for part in view.page.url.partition("?")[2].split("&") if part)
    notice = lambda words: view.page.get_by_role("alert").filter(has_text=words)
    gone = "The link may be wrong"
    focused = lambda: view.page.evaluate("document.activeElement.ariaLabel || document.activeElement.textContent")
    title = lambda: view.page.get_by_role("region", name="Replay", exact=True).locator("h2")

    def kept(t, shown, what, words=gone):
        notice(words).wait_for()
        # Long enough for a redirect to have replaced the address.
        view.page.wait_for_timeout(150)
        want = {"t": t} | ({"view": shown} if shown != "timeline" else {})
        check(query() == want, f"{what} left ?{query()}, not ?{want}")
        check(title().count() == 0, f"{what} shows another play")
        check(button("Share this moment").count() == 0, f"{what} offers to share a missing play")
        check(view.page.locator("[role=alert] button").evaluate_all("(all) => all.every((b) => b.getBoundingClientRect().height >= 43.9)"), f"{what} has a small button")
        check(button(names[shown]).get_attribute("aria-pressed") == "true", f"{what} left {names[shown]}")

    def chosen(t, what, kind="final"):
        """The page shows this play. The address alone matches while it still looks."""
        page = view.page
        page.wait_for_function("(t) => new URL(location).searchParams.get('t') === t", arg=t)
        page.get_by_role("alert").first.wait_for(state="detached")
        moment = button("Share this moment")
        moment.wait_for(state="visible" if t else "detached")
        check(page.get_by_text("Looking for this play").count() == 0, f"{what}, but still looks for a play")
        if not t:
            return
        # A pointer left over the chart would preview another play.
        page.mouse.move(0, 0)
        index = next(i for i, p in enumerate(feed(kind)) if f"e{p['eventId']}" == t)
        Chart(view, PROBABILITY).shows(index + 1, what, f"t={t}(&|$)")
        if query().get("view") == "replay":
            check(title().count() == 1, f"{what}, but Replay shows no play")

    goals = [f"e{p['eventId']}" for p in feed("final") if p["typeDescKey"] == "goal"]
    names = {"timeline": "Timeline", "replay": "Replay", "shots": "Shot map"}
    link = lambda t, shown: fx.path("final", f"?t={t}" + (f"&view={shown}" if shown != "timeline" else ""))
    for shown, name in names.items():
        for t in ("e9999", "bogus"):
            view.open(link(t, shown), slider)
            kept(t, shown, f"{t} in {name}")
            if t == "e9999":
                view.shoot(view.page, f"missing-{shown}")
                button("First goal").focus()
                view.page.keyboard.press("Enter")
                chosen(goals[0], f"First goal opens it in {name}")
                check(query().get("view", "timeline") == shown, f"First goal left {name}")
            else:
                button("Full timeline").focus()
                view.page.keyboard.press("Enter")
                chosen(None, f"Full timeline opens from {name}")
                check(query() == {}, f"Full timeline left ?{query()}")
                name = "Timeline"
            check(focused() == name, f"a choice left the focus on {focused()}, not {name}")
            view.close()

    # Changing the view, or leaving and coming back, isn't choosing a play.
    view.open(link("e9999", "timeline"), slider)
    for shown in ("replay", "shots", "timeline", "replay"):
        button(names[shown]).click()
        kept("e9999", shown, f"switching to {shown}")
    # A narrow screen opens the schedule on its own, which is one more step back.
    games = view.page.get_by_role("link", name=re.compile("^Games"))
    steps = -2 if games.count() else -1
    if steps == -2:
        games.click()
    view.page.locator(f"a[href*='{fx.GAMES['overtime']}']").first.click()
    view.page.wait_for_url(f"**/{fx.GAMES['overtime']}/**")
    slider(view.page).wait_for()
    view.page.get_by_role("alert").first.wait_for(state="detached")
    view.page.evaluate("(n) => history.go(n)", steps)
    view.page.wait_for_url(f"**/{fx.GAMES['final']}/**")
    slider(view.page).wait_for()
    kept("e9999", "replay", "Back")

    # Next goal still works, and what it shares opens on the same play.
    button("Next goal").click()
    chosen(goals[0], "Next goal starts at the first")
    button("Next goal").click()
    chosen(goals[1], "Next goal goes to the second")
    # The fixture has no lineup. That panel shrinks when its request fails, which
    # can move the button out from under a click.
    view.page.get_by_text("The lineup isn’t available for this play").wait_for()
    button("Share this moment").click()
    shared = view.page.evaluate("shared[0]").partition("dylanskinner.dev")[2]
    check(shared.endswith(f"?t={goals[1]}&view=replay"), f"the second goal shares {shared}")
    view.close()
    for shown in names:
        view.open(shared if shown == "replay" else link(goals[1], shown), slider)
        chosen(goals[1], f"a shared goal opens in {shown}")
        view.close()
    # A Replay nobody aimed at a play still starts at the first goal.
    view.open(fx.path("final", "?view=replay"), slider)
    chosen(goals[0], "Replay starts at the first goal")
    view.close()

    # A live feed that gains the play, loses it to a correction, fails, and is slow.
    # The play is the last goal. Others come before and after it, so opening the
    # first goal or the latest play instead can't pass.
    plays = [p["eventId"] for p in feed("live")]
    scored = [p["eventId"] for p in feed("live") if p["typeDescKey"] == "goal"]
    late = scored[-1]
    assert late not in (scored[0], plays[-1]), "the late play needs a goal before it and a play after it"
    heading = "Stone puts Washington ahead"
    server = {"lacks": {late}, "fail": False, "hold": False, "held": []}

    def snapshot(route):
        body = route.request.post_data_json or {}
        if route.request.method != "POST" or body.get("p_game_id") != fx.GAMES["live"]:
            return route.fallback()
        if server["hold"]:
            return server["held"].append(route)
        headers = {"access-control-allow-origin": "*"}
        if server["fail"]:
            return route.fulfill(status=500, json={"message": "fixture"}, headers=headers)
        result = fx.snapshot("live")
        result["play_by_play"]["plays"] = [p for p in result["play_by_play"]["plays"] if p["eventId"] not in server["lacks"]]
        route.fulfill(json=result, headers=headers)

    view.context.route("**/rpc/nhl_game_snapshot", snapshot)
    waiting = "It will open here if it arrives"
    live = lambda t, shown: fx.path("live", f"?t={t}" + (f"&view={shown}" if shown != "timeline" else ""))

    def press_refresh():
        # It ignores a press while the last update is running.
        view.page.locator("button[aria-label=Refresh][aria-disabled=false]").wait_for()
        button("Refresh").evaluate("(e) => e.click()")

    def refresh(**state):
        server.update(state)
        with view.page.expect_response("**/rpc/nhl_game_snapshot"):
            press_refresh()

    for shown in names:
        server.update(lacks={late})
        view.open(live(f"e{late}", shown), slider)
        kept(f"e{late}", shown, f"a late play in {shown}", waiting)
        if shown == "replay":
            button("Next goal").focus()
        else:
            button("First goal").focus()
        refresh(lacks=set())
        chosen(f"e{late}", f"a late play opens in {shown}", "live")
        want = "Next goal" if shown == "replay" else names[shown]
        check(focused() == want, f"the late play moved the focus to {focused()}, not {want}")
        refresh(lacks={late})
        kept(f"e{late}", shown, f"a removed play in {shown}", waiting)
        check(focused() == want, f"the removed play moved the focus to {focused()}, not {want}")
        if shown == "replay":
            view.shoot(view.page, "missing-live")
            refresh(fail=True)
            kept(f"e{late}", shown, "a failed update", "in the last available game data")
            refresh(fail=False, lacks=set())
            chosen(f"e{late}", "the play comes back", "live")
            check(title().inner_text() == heading, f"the play that came back is {title().inner_text()}")
        view.close()

    # A play asked for while an update is on its way isn't called missing yet.
    for shown in names:
        server.update(lacks={late}, hold=False, held=[])
        page = view.open(fx.path("live"), slider)
        server.update(lacks=set(), hold=True)
        press_refresh()
        page.evaluate("(to) => { history.pushState(null, '', to); dispatchEvent(new PopStateEvent('popstate')) }", live(f"e{late}", shown))
        page.get_by_role("status").filter(has_text="Looking for this play").wait_for()
        check(page.get_by_role("alert").count() == 0 and query()["t"] == f"e{late}", f"{shown} calls a play missing before the update arrives")
        check(button("Share this moment").count() == 0 and title().count() == 0, f"{shown} opens a play before the update arrives")
        server.update(hold=False)
        for route in server["held"]:
            snapshot(route)
        chosen(f"e{late}", f"the play opens in {shown} with the update", "live")
        if shown == "replay":
            check(title().inner_text() == heading, f"the update opened {title().inner_text()}")
        view.close()

    # Before the first play the views are off, so they can't take the focus.
    seen = """(e) => new Promise((done) => new IntersectionObserver(([{ intersectionRatio }], watch) => {
      watch.disconnect();
      done(intersectionRatio > 0.9);
    }).observe(e))"""
    for choose in (True, False):
        server.update(lacks=set(plays))
        view.open(live("e9999", "replay"), lambda p: notice(waiting))
        check(button("Replay").is_disabled(), "Replay is on without plays")
        check(query() == {"t": "e9999", "view": "replay"}, f"an empty feed left ?{query()}")
        button("Full timeline").focus()
        if choose:
            view.page.keyboard.press("Enter")
            chosen(None, "Full timeline opens on an empty feed")
            check(query() == {}, f"Full timeline left ?{query()} on an empty feed")
            check(focused() == "Refresh", f"an empty feed left the focus on {focused()}, not Refresh")
            check(button("Refresh").evaluate("(e) => e.matches(':focus-visible')"), "Refresh has the focus and no ring")
            check(button("Refresh").evaluate(seen), "Refresh has the focus off the screen")
            # Plays that arrive later leave it there.
            refresh(lacks=set())
            slider(view.page).wait_for()
            check(focused() == "Refresh", f"the first plays moved the focus to {focused()}")
        else:
            # Plays arrive without the one asked for, so the notice and its focus stay.
            refresh(lacks=set())
            slider(view.page).wait_for()
            kept("e9999", "replay", "the first plays", waiting)
            check(focused() == "Full timeline", f"the first plays moved the focus to {focused()}")
        view.close()


# Viewport width and height, and the root font size, for a phone on its side,
# a page zoomed far in, and a reader who has asked for larger text.
CRAMPED = ((360, 844, 24), (320, 844, 32), (320, 256, 16), (568, 250, 16), (320, 256, 24), (320, 256, 32))
# What the focus is on, how much of it is inside the screen and every box that
# clips it, and whether it is really the thing painted there.
FOCUSED = """() => {
  const el = document.activeElement, b = el.getBoundingClientRect();
  let [left, top, right, bottom] = [0, 0, innerWidth, innerHeight];
  for (let up = el.parentElement; up; up = up.parentElement) {
    if (getComputedStyle(up).overflowY === 'visible') continue;
    const c = up.getBoundingClientRect();
    [left, top, right, bottom] = [Math.max(left, c.left), Math.max(top, c.top), Math.min(right, c.right), Math.min(bottom, c.bottom)];
  }
  const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
  // Close stays put while the links scroll, so it could cover one.
  const close = document.querySelector('[role=dialog] [aria-label=Close]')?.getBoundingClientRect();
  const covered = close && el.ariaLabel !== 'Close' && b.left < close.right && b.right > close.left && b.top < close.bottom - 0.5 && b.bottom > close.top;
  return {
    name: el.ariaLabel ?? el.textContent.trim(), size: [b.width, b.height],
    seen: b.left >= left - 0.5 && b.top >= top - 0.5 && b.right <= right + 0.5 && b.bottom <= bottom + 0.5 && el.contains(hit) && !covered,
  };
}"""


# Viewport width and root font size. At 768 and 896px, large text also makes the
# desktop's side padding large, so a wide screen has a narrow list. Normal text
# keeps each drawing beside its title, and the pager and footer links on one line.
REFLOW = ((320, 24), (320, 32), (360, 24), (768, 32), (896, 32), (320, 16), (640, 16), (768, 16), (1280, 16))
# Body clips what runs off the side, so scrollWidth misses it. Measure the boxes
# and the painted words instead. Hidden words have no place on the screen.
BOUNDS = """() => {
  const words = (el) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), found = [];
    while (walk.nextNode()) {
      if (walk.currentNode.parentElement.closest('.sr-only, .katex-mathml')) continue;
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      found.push(...range.getClientRects());
    }
    return found.filter((b) => b.width);
  };
  const name = (el) => el.textContent.trim().slice(0, 50);
  const middle = (el) => { const b = el.getBoundingClientRect(); return b.y + b.height / 2 };
  const level = (all) => Math.max(...all.map(middle)) - Math.min(...all.map(middle)) < 2;
  // Whether any painted word or box of one meets one of the other.
  const meet = (some, others) => some.some((a) => others.some((b) =>
    a.right > b.left + 0.5 && a.left < b.right - 0.5 && a.bottom > b.top + 0.5 && a.top < b.bottom - 0.5));
  const box = (el) => el.getBoundingClientRect();
  const pager = [...document.querySelector('nav[aria-label=Pagination]')?.children ?? []];
  const links = [...document.querySelectorAll('footer a')], note = document.querySelector('footer p');
  // Search also lists its suggestions, which have no title.
  const rows = [...document.querySelectorAll('main li:has(h2)')].map((row) => ({
    title: row.querySelector('h2'), date: row.querySelector('time'), art: row.querySelector('svg[viewBox="0 0 88 72"]'),
    about: row.querySelector('p'), extra: [...row.querySelectorAll('p + div > *')],
  }));
  const texts = rows.flatMap((row) => [row.title, row.date, row.about, ...row.extra]);
  const drawn = rows.filter((row) => row.art);
  const parts = [...pager, note, ...links, ...texts, ...drawn.map((row) => row.art)];
  return {
    over: document.documentElement.scrollWidth - innerWidth,
    outside: parts.filter((el) => [el.getBoundingClientRect(), ...words(el)].some((b) => b.left < -0.5 || b.right > innerWidth + 0.5))
      .map((el) => name(el) || 'a drawing'),
    // Words wider than the column they were given. The title and the date share one.
    spilt: [...[note, ...links, ...texts].map((el) => [el, el]), ...rows.flatMap(({ title, date }) => [[title, title.parentElement], [date, title.parentElement]])]
      .filter(([el, column]) => words(el).some((b) => b.left < box(column).left - 0.5 || b.right > box(column).right + 0.5)).map(([el]) => name(el)),
    covered: drawn.filter(({ title, date, about, extra, art }) => meet([title, date, about, ...extra].flatMap(words), [box(art)]))
      .map((row) => name(row.title)),
    dated: rows.filter(({ title, date }) => meet(words(title), words(date))).map((row) => name(row.title)),
    // Beside means right of the title and on one of its lines.
    datedBeside: rows.filter(({ title, date }) => box(date).left >= box(title).right - 0.5 && box(date).top < box(title).bottom).length,
    footerMeets: links.filter((link, i) => meet([box(link)], [...words(note), ...links.slice(i + 1).map(box)])).map(name),
    rows: rows.length, drawn: drawn.length,
    // On phones the drawing is centred beside the title and date, above the
    // description. From 640px it is centred beside all three.
    beside: drawn.filter(({ title, about, art }) => {
      const a = box(art), b = box(title.parentElement), wide = innerWidth >= 640;
      const [top, bottom] = [Math.min(a.top, b.top), wide ? box(about).bottom : Math.max(a.bottom, b.bottom)];
      return a.left >= b.right && Math.abs(middle(art) - (top + bottom) / 2) < 2
        && (wide ? a.left >= box(about).right : box(about).top >= a.bottom);
    }).length,
    pager: pager.map(name), links: links.map(name),
    counterLines: pager.length ? new Set(words(pager[1]).map((b) => Math.round(b.top))).size : 1,
    // Reading order: each part is right of the last one or on a later line.
    ordered: [pager, links].every((all) => all.slice(1).every((el, i) => {
      const a = all[i].getBoundingClientRect(), b = el.getBoundingClientRect();
      return b.left >= a.right || b.top >= a.bottom;
    })),
    level: (!pager.length || level(pager)) && level(links),
  };
}"""


def reflow(view):
    """The lists, the pager and the footer fit the screen at any text size."""
    check, page = view.check, view.page
    page.goto(view.base + "/blog")
    count = page.get_by_role("navigation", name="Pagination").locator("[aria-live]").text_content()
    last = int(count.split("/")[1])
    blog = {f"/blog?page={number}" if number > 1 else "/blog": number for number in (1, 2, last)}
    # The other lists have no drawings, and may have no pager.
    for url in (*blog, "/projects", "/talks", "/search?q=learning"):
        number = blog.get(url)
        page.goto(view.base + url)
        page.locator("main li h2").first.wait_for()
        steady(page)
        for width, text in REFLOW:
            at = f"on {url} at {width}px with {text}px text"
            page.set_viewport_size({"width": width, "height": 844})
            page.evaluate("(px) => { document.documentElement.style.fontSize = px + 'px' }", text)
            view.settle()
            # Buttons take a moment to change size with the text.
            page.wait_for_function("() => ![...document.querySelectorAll('nav[aria-label=Pagination], footer')]"
                                   ".some((el) => el.getAnimations({ subtree: true }).length)")
            now = page.evaluate(BOUNDS)
            check(now["over"] <= 0, f"the page is {now['over']}px too wide {at}")
            check(not now["outside"], f"{now['outside']} leave the screen {at}")
            check(now["rows"], f"the list is empty {at}")
            check(not now["spilt"], f"{now['spilt']} are wider than their columns {at}")
            check(not now["dated"], f"the date covers {now['dated']} {at}")
            check(not now["footerMeets"], f"{now['footerMeets']} cover other words in the footer {at}")
            if number:
                check(now["drawn"], f"no row has a drawing {at}")
            check(not now["covered"], f"the drawing covers {now['covered']} {at}")
            check(now["counterLines"] == 1, f"the page count is on {now['counterLines']} lines {at}")
            if number:
                check("|".join(now["pager"]) == f"Previous page|{number} / {last}|Next page", f"the pager reads {now['pager']} {at}")
            check(now["links"] == ["Github", "LinkedIn", "Contact"], f"the footer links are {now['links']} {at}")
            check(now["ordered"], f"the pager or the footer is out of order {at}")
            if text == 16:
                check(now["beside"] == now["drawn"], f"only {now['beside']} of {now['drawn']} drawings are beside their titles {at}")
                check(now["level"], f"the pager or the footer's links wrap {at}")
                beside = now["rows"] if width >= 640 else 0
                check(now["datedBeside"] == beside, f"{now['datedBeside']} of {now['rows']} dates are beside their titles, not {beside}, {at}")
            if view.shots:
                place = re.sub(r"\W+", "-", url.strip("/"))
                parts = [("row", page.locator("main li:has(h2)").first), ("footer", page.locator("footer"))]
                if now["pager"]:
                    parts.append(("pager", page.get_by_role("navigation", name="Pagination")))
                for part, target in parts:
                    view.shoot(target, f"reflow-{part}-{place}-{width}-{text}px")


def menu(view):
    """The header's menu, on screens where it once ran off the edge."""
    check = view.check
    view.browser_zoom()
    page = view.open("/blog", lambda p: p.get_by_role("heading", level=1))
    opener = page.get_by_role("button", name="Open menu")
    dialog = page.get_by_role("dialog", name="Dylan Skinner")
    links = ["Index", "Blog", "Projects", "Talks", "Live NHL", "Resume"]
    press = lambda el: el.tap() if view.touch else el.click()

    def resized():
        """Buttons take a moment to change size with the text."""
        view.settle()
        page.wait_for_function("() => !document.querySelector('header').getAnimations({ subtree: true }).length")

    def restored():
        """The focus comes back in a timer, just after the menu has gone."""
        try:
            page.wait_for_function("(el) => el === document.activeElement", arg=opener.element_handle(), timeout=1000)
            return True
        except TimeoutError:
            return False

    for width, height, text in CRAMPED:
        at = f"at {width}x{height} with {text}px text"
        page.set_viewport_size({"width": width, "height": height})
        page.evaluate("(px) => { document.documentElement.style.fontSize = px + 'px'; scrollTo(0, 0) }", text)
        resized()
        outside = page.locator("header :is(a, button)").evaluate_all("""(all) => all.filter((el) => {
          const b = el.getBoundingClientRect();
          return b.width && (b.left < 0 || b.right > innerWidth);
        }).map((el) => el.ariaLabel ?? el.textContent)""")
        check(not outside, f"{outside} leave the header {at}")
        if outside:
            continue
        press(opener)
        dialog.wait_for()
        moving = dialog.evaluate("(el) => el.getAnimations().length")
        check(not (moving and view.still), f"the menu slides in with reduced motion {at}")
        page.wait_for_function("(el) => !el.getAnimations().length", arg=dialog.element_handle())
        box = dialog.bounding_box()
        check(box["x"] >= 0 and box["x"] + box["width"] <= width + 0.5, f"the menu leaves the screen {at}")
        # Radix moves the focus between the last stop and the first itself, so
        # go round twice.
        for lap, want in [(n, name) for n in (1, 2) for name in ("Close", *links)]:
            now = page.evaluate(FOCUSED)
            check(now["name"] == want, f"the focus is on {now['name']}, not {want}, on lap {lap} {at}")
            check(now["seen"], f"{want} has the focus out of sight on lap {lap} {at}")
            if want == "Close":
                check(min(now["size"]) >= 44, f"Close is {now['size']}px {at}")
            page.keyboard.press("Tab")
            view.settle()
        check(page.evaluate(FOCUSED)["name"] == "Close", f"Tab left the menu {at}")
        page.keyboard.press("Shift+Tab")
        view.settle()
        now = page.evaluate(FOCUSED)
        check(now["name"] == "Resume" and now["seen"], f"Shift+Tab reached {now} {at}")
        if view.shots:
            page.screenshot(path=f"{view.shots}/menu-{width}x{height}-{text}px-{view.mode}-{view.browser}.png")
        page.keyboard.press("Escape")
        dialog.wait_for(state="detached")
        check(restored(), f"Escape lost the focus {at}")
        press(opener)
        press(dialog.get_by_role("button", name="Close"))
        dialog.wait_for(state="detached")
        check(restored(), f"Close lost the focus {at}")
    page.evaluate("document.documentElement.style.fontSize = ''")
    page.set_viewport_size({"width": 1280, "height": 844})
    resized()
    check(not opener.is_visible(), "the desktop header has a menu button")
    rows = page.locator("header :is(a, button):visible").evaluate_all(
        "(all) => all.map((el) => { const b = el.getBoundingClientRect(); return b.y + b.height / 2 })")
    check(len(rows) == 9 and max(rows) - min(rows) < 4, f"the desktop header is on several rows, {rows}")
    reflow(view)
    view.close()


def commands(view):
    """The palette answers to Ctrl or Command K and its named commands only."""
    check = view.check
    view.browser_zoom()
    # Record copies instead of touching the real clipboard.
    view.context.add_init_script("""(() => {
      window.copied = [];
      const writeText = async (text) => { window.copied.push(text); };
      Object.defineProperty(navigator, 'clipboard', { value: { writeText } });
    })()""")
    # Here, as a Live NHL page has no use for KaTeX and so shows if the palette loads it.
    page = view.open("/live-nhl/performance", lambda p: p.locator("figure svg[role=img]").first)
    page.on("dialog", lambda dialog: dialog.accept())
    press = page.keyboard.press
    palette = page.get_by_role("dialog", name="Command palette")
    menu = page.get_by_role("dialog", name="Dylan Skinner")
    themes = page.get_by_role("menu")
    field = palette.get_by_role("combobox")
    search = page.get_by_role("button", name="Search", exact=True)
    state = "() => [document.documentElement.dataset.theme, window.copied]"
    first = page.evaluate(state)[0]

    def tap(target):
        target.tap() if view.touch else target.click()

    def letters(where):
        # One at a time, as a second T would undo the first.
        for key in ("e", "t", "E", "T"):
            press(key)
            view.settle()
            got = page.evaluate(state)
            check(got == [first, []], f"{key} {where} left {got}")

    def closed(layer, opener, what):
        layer.wait_for(state="detached")
        view.settle()
        check(opener.evaluate("(e) => e === document.activeElement"), f"{what} doesn't give focus back")

    letters("on the page")
    theme = page.get_by_role("button", name="Theme", exact=True)
    layers = [(theme, themes, "the theme menu")]
    if page.viewport_size["width"] < 1280:
        layers.append((page.get_by_role("button", name="Open menu"), menu, "the site menu"))
    for opener, layer, name in layers:
        opener.focus()
        press("Enter")
        layer.wait_for()
        letters(f"in {name}")
        press("Control+k")
        page.wait_for_timeout(300)
        check(palette.count() == 0 and layer.is_visible(), f"Ctrl K reaches past {name}")
        press("Escape")
        closed(layer, opener, name)

    for keys in ("Control+k", "Meta+k"):
        search.focus()
        press(keys)
        palette.wait_for()
        view.settle()
        check(field.evaluate("(e) => e === document.activeElement"), f"{keys} doesn't focus the field")
        letters("in the palette")
        check(field.input_value() == "etET", f"the palette's field holds {field.input_value()!r}")
        press(keys)
        closed(palette, search, f"{keys} again")

    # Every key the palette shows has to work.
    tap(search)
    palette.wait_for()
    hints = palette.locator("[data-slot=kbd]").all_text_contents()
    check(set(hints) == {"↑", "↓", "↵", "Esc"}, f"the palette shows keys {hints}")

    # A title's maths is plain text, which the header can show without KaTeX.
    field.fill("feature")
    hit = palette.get_by_role("option", name="Feature Selection Using L¹ Regularization and Stepwise Feature Removal")
    hit.wait_for()
    titles = palette.get_by_role("option").all_text_contents()
    check(not [t for t in titles if re.search(r"[$\\^{}]", t)], f"raw maths in {titles}")
    end = hit.locator("span").first.evaluate("""(e) => {
      const range = document.createRange(), at = e.textContent.indexOf('¹');
      range.setStart(e.firstChild, at);
      range.setEnd(e.firstChild, at + 1);
      return e.getBoundingClientRect().right - range.getBoundingClientRect().right;
    }""")
    check(end > 20, f"L¹ ends {end:.0f}px before its title is cut off")
    check(not [u for u in view.scripts if "katex" in u.lower()], "the palette loads KaTeX")
    page.wait_for_timeout(300)
    view.shoot(page, "palette")
    press("Escape")
    closed(palette, search, "Escape")

    # The two commands still work by name, with the keyboard and by pointer.
    dark = first == "dark"
    for name, want in (
        ("Copy email", [first, ["DylanSkinner65@gmail.com"]]),
        (f"Toggle {'light' if dark else 'dark'} mode", ["light" if dark else "dark", ["DylanSkinner65@gmail.com"]]),
    ):
        search.focus()
        press("Control+k")
        field.fill(name)
        action = palette.get_by_role("option", name=name, exact=True)
        action.wait_for()
        # A search result or "Search everything" comes first.
        for _ in range(12):
            if action.get_attribute("aria-selected") == "true":
                break
            press("ArrowDown")
            view.settle()
        press("Enter")
        closed(palette, search, name)
        got = page.evaluate(state)
        check(got == want, f"{name} by keyboard left {got}")
    tap(search)
    tap(palette.get_by_role("option", name=f"Toggle {'dark' if dark else 'light'} mode", exact=True))
    closed(palette, search, "Toggle by pointer")
    tap(search)
    tap(palette.get_by_role("option", name="Copy email", exact=True))
    closed(palette, search, "Copy email by pointer")
    got = page.evaluate(state)
    check(got == [first, ["DylanSkinner65@gmail.com"] * 2], f"the commands by pointer left {got}")
    view.close()


GROUPS = (probability, moments, forecasts, shots, schedule, performance, versions, maps, map_search, menu, commands)


def run(job):
    name, mode, group, base, folder = job
    with sync_playwright() as p:
        # The maps need WebGL, which a machine without a graphics card draws in software.
        browser = launch(p, name, **({"args": ["--enable-unsafe-swiftshader"]} if name == "chrome" else {}))
        view = View(browser, name, base, mode, folder, group.__name__)
        try:
            group(view)
        except Exception as error:  # Report it with the other failures.
            stopped(view.check, error)
            view.check.finish()
        browser.close()
    return view.check.name, view.check.passed, view.check.failed


def serve(folder):
    vite = ["node", "node_modules/vite/bin/vite.js"]
    env = {**os.environ, "VITE_SUPABASE_URL": f"https://{fx.HOST}", "VITE_SUPABASE_ANON_KEY": "fixture"}
    subprocess.run([*vite, "build", "--outDir", folder, "--logLevel", "error"], cwd=ROOT, env=env, check=True)
    server = subprocess.Popen(
        [*vite, "preview", "--outDir", folder, "--port", str(PORT), "--strictPort"], cwd=ROOT, stdout=subprocess.DEVNULL
    )
    return ready(server, PORT)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", choices=["chrome", "webkit"])
    parser.add_argument("--url")
    parser.add_argument("--shots")
    parser.add_argument("--only", choices=[g.__name__ for g in GROUPS])
    args = parser.parse_args()
    if args.shots:
        Path(args.shots).mkdir(parents=True, exist_ok=True)
    browsers = [args.browser] if args.browser else ["chrome", "webkit"]
    groups = [g for g in GROUPS if args.only in (None, g.__name__)]
    with tempfile.TemporaryDirectory() as folder:
        server = None if args.url else serve(folder)
        base = args.url or f"http://localhost:{PORT}"
        jobs = [(b, m, g, base, args.shots) for g in groups for m in MODES for b in browsers]
        try:
            with ProcessPoolExecutor(workers(6)) as pool:
                bad = report(pool.map(run, jobs))
        finally:
            if server:
                server.terminate()
    sys.exit(bool(bad))


if __name__ == "__main__":
    main()
