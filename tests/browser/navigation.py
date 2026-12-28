# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow==13.0.0", "playwright==1.66.1"]
# ///
"""Checks where links, Back and Forward leave the reader, in real browsers.

Run with `npm run test:navigation`. It takes the same options as figures.py.
Every trip checks both the scroll and the focus, since either can be right
while the other sends the next Tab or arrow key somewhere else.
"""

import argparse
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from figures import PORT, Checks, launch, report, serve, settle, stopped, value, workers
from playwright.sync_api import sync_playwright

# name: (viewport, touch, theme, reduced motion)
MODES = {
    "desktop": ((1366, 768), False, "light", "reduce"),
    "desktop-motion": ((1280, 860), False, "dark", "no-preference"),
    "phone": ((390, 844), True, "dark", "reduce"),
    "small-phone": ((320, 700), True, "light", "no-preference"),
}
XGBOOST = "/blog/xgboost"
CRITERIA = "/blog/aic-bic"
LANGUAGES = "/blog/agents-are-just-a-while-loop"

ACTIVE = """() => {
  const el = document.activeElement, { top, bottom } = el.getBoundingClientRect();
  return { tag: el.tagName, text: el.textContent.trim().slice(0, 60), href: el.getAttribute('href'),
    top, seen: el !== document.body && bottom > 0 && top < innerHeight, y: scrollY };
}"""


# The address of the link after the focus, or null when nothing has focus or a
# field or button comes first.
NEXT = """() => {
  const from = document.activeElement;
  if (from === document.body) return null;
  const next = [...document.querySelectorAll('a[href], button, input, [tabindex="0"]')].find(
    (el) => from.compareDocumentPosition(el) & 4 && !el.disabled && el.tabIndex >= 0 && el.offsetParent);
  return next.getAttribute('href');
}"""


# Every place the page is drawn at from the next click on.
TRAVEL = """() => {
  addEventListener('click', () => {
    window.travel = [scrollY];
    const look = () => { if (scrollY !== travel.at(-1)) travel.push(scrollY); requestAnimationFrame(look) };
    look();
  }, { once: true, capture: true });
}"""
# The article's text. In a build its figures' code can match too, but that only
# loads once the text is there.
ARTICLE = re.compile(r"/xgboost[^/]*\.(md|js)")
EXAMPLE = ".prose h3:has-text('Python Example')"


class Reader:
    """One page, used by keyboard or by finger."""

    def __init__(self, browser, name, base, mode, shots, trip):
        size, self.touch, theme, motion = MODES[mode]
        self.name, self.mode, self.still_motion = name, mode, motion == "reduce"
        self.base, self.shots, self.file = base, shots, f"{trip}-{mode}-{name}"
        self.check = Checks(f"{name} {mode} {trip}", shots)
        self.page = self.check.page = browser.new_context(
            viewport={"width": size[0], "height": size[1]},
            has_touch=self.touch,
            color_scheme=theme,
            reduced_motion=motion,
        ).new_page()
        self.page.set_default_timeout(30000)
        self.page.on("pageerror", lambda e: self.check.threw(f"page error: {e}"))

    def open(self, path, ready="main h1"):
        self.page.goto(self.base + path)
        self.arrive(ready)

    def arrive(self, ready):
        self.page.wait_for_selector(ready, timeout=60000)
        self.still()

    def still(self):
        """Wait until the page has stopped scrolling and growing."""
        self.page.evaluate("window.stillFor = 0; window.lastPlace = null")
        self.page.wait_for_function(
            "() => { const now = `${scrollY} ${document.body.scrollHeight} ${document.fonts.status}`;"
            "window.stillFor = now === window.lastPlace ? (window.stillFor ?? 0) + 1 : 0;"
            "window.lastPlace = now; return window.stillFor > 4 }",
            polling=60,
        )

    def active(self):
        settle(self.page)
        return self.page.evaluate(ACTIVE)

    def follow(self, link, ready=None):
        """Open a link and return where the reader was when they did."""
        link.scroll_into_view_if_needed()
        self.still()
        if self.touch:
            y = self.page.evaluate("scrollY")
            link.tap()
        else:
            link.focus()
            y = self.page.evaluate("scrollY")
            self.page.keyboard.press("Enter")
        settle(self.page)
        if ready:
            self.arrive(ready)
        self.still()
        return y

    def back(self, ready=None):
        self.page.go_back()
        if ready:
            self.arrive(ready)
        self.still()

    def tab(self, back=False):
        self.page.keyboard.press("Shift+Tab" if back else "Tab")
        return self.active()

    def returned(self, y, href, when):
        now = self.active()
        self.check(abs(now["y"] - y) <= 2, f"{when} is at {now['y']:.0f}, not {y:.0f}")
        self.check(now["href"] == href and now["seen"], f"{when} has focus on {now}")

    def example(self, when):
        now = self.active()
        self.check(now["text"] == "Python Example" and now["seen"], f"{when} has focus on {now}")

    def shoot(self, what):
        """Save what the reader sees, without moving them.

        WebKit loads a stylesheet for each screenshot. It then scrolls back to
        the fragment in the address and drops the focus, so take that out of
        the address for the moment.
        """
        if not self.shots:
            return
        place = "[scrollY, document.activeElement === window.shotFrom]"
        self.page.evaluate("window.shotFrom = document.activeElement")
        y = self.page.evaluate("scrollY")
        url = self.page.evaluate("location.href")
        self.page.evaluate("history.replaceState(history.state, '', location.pathname + location.search)")
        self.page.screenshot(path=str(Path(self.shots) / f"{self.file}-{what}.png"))
        self.page.evaluate("(url) => history.replaceState(history.state, '', url)", url)
        now = self.page.evaluate(place)
        self.check(now == [y, True], f"the {what} screenshot moved the page from {y} to {now}")


def section(r):
    """A link to a section, and the way back."""
    page, check = r.page, r.check
    ready = EXAMPLE
    r.open(XGBOOST, ready)
    link = page.locator("a[href='#python-example']")
    page.evaluate(TRAVEL)
    y = r.follow(link)
    travel = page.evaluate("travel")
    between = [at for at in travel if min(abs(at - travel[0]), abs(at - travel[-1])) > 500]
    if r.still_motion:
        check(not between, f"the jump moved for a reader who asked for no motion: {between[:5]}")
    else:
        check(len(between) > 2, "the jump didn't move smoothly")
    check(page.url.endswith("#python-example"), f"the address is {page.url}")
    r.example("the jump")
    r.shoot("jump")
    top, start = r.active()["y"], page.locator(ready).evaluate("el => el.getBoundingClientRect().top + scrollY")
    now = r.tab()
    check(now["seen"] and now["top"] + now["y"] >= start - 1, f"Tab after the jump went to {now}")
    r.shoot("tab")
    r.tab(back=True)
    r.back()
    r.returned(y, "#python-example", "Back")
    r.shoot("back")
    page.go_forward()
    r.still()
    now = r.active()
    check(now["y"] > y + 1000 and (now["seen"] or now["tag"] == "BODY"), f"Forward went to {now}")

    # A copied address, then a reload after reading on.
    r.open("/talks")
    r.open(f"{XGBOOST}#python-example", ready)
    r.example("the copied address")
    check(abs(r.active()["y"] - top) < 400, f"the copied address opens at {r.active()['y']}")
    page.mouse.move(100, 300)
    page.keyboard.press("PageDown")
    r.still()
    y = page.evaluate("scrollY")
    page.reload()
    r.arrive(ready)
    check(abs(r.active()["y"] - y) <= 2, f"a reload went from {y} to {r.active()['y']}")


def slow(r):
    """A link to a section of an article that is slow, or fails, to load."""
    page, check = r.page, r.check
    address = f"{XGBOOST}#python-example"

    def link():
        r.open("/talks")
        return lambda: page.goto(r.base + address)

    def hold(leave=link):
        """Go to the article with its text held back. Returns how to let it through."""
        waiting, held = [], True

        def keep(route):
            if held:
                waiting.append(route)
            else:
                route.continue_()

        go = leave()
        page.route(ARTICLE, keep)
        go()
        page.get_by_text("Loading article").wait_for(state="attached", timeout=60000)

        def release():
            # Removing the route first would let these through by itself.
            nonlocal held
            held = False
            for route in waiting:
                route.continue_()
            page.unroute(ARTICLE)

        return release

    release = hold()
    if r.mode == "desktop":
        page.wait_for_timeout(10500)  # Longer than the page is watched for.
    release()
    r.arrive(EXAMPLE)
    r.example("a slow article")

    # Back to the end of the article, from a list that was loaded again. The
    # link there is on the page before the text is.
    places = []

    def read():
        r.open(XGBOOST, EXAMPLE)
        places.append(r.follow(page.get_by_role("link", name="Back to Blog"), "main li a"))
        page.reload()
        r.arrive("main li a")
        return page.go_back

    release = hold(read)
    if r.mode == "desktop":
        page.wait_for_timeout(10500)
    release()
    r.arrive(EXAMPLE)
    now = r.active()
    check(abs(now["y"] - places[0]) < 100, f"Back to a slow article is at {now['y']}, not {places[0]}")
    check(now["seen"] and "Back to Blog" in now["text"], f"Back to a slow article has focus on {now}")

    # A key that moves nothing is not a reason to give up.
    release = hold()
    page.keyboard.press("Shift")
    release()
    r.arrive(EXAMPLE)
    r.example("a slow article, after a key press,")

    # Someone who has started reading, or left, isn't pulled away.
    release = hold()
    page.keyboard.press("PageDown")
    page.wait_for_function("scrollY > 50")
    release()
    r.arrive(EXAMPLE)
    now = r.active()
    check(now["y"] < 2000 and now["text"] != "Python Example", f"a reader who scrolled was taken to {now}")
    release = hold()
    r.follow(page.locator("header a[href='/']").first, "main h1")
    release()
    r.still()
    now = r.active()
    check(now["y"] == 0 and now["text"] != "Python Example", f"a reader who left was taken to {now}")

    # The first try fails. "Try again" can be below the fold on a phone.
    r.open("/talks")
    page.route(ARTICLE, lambda route: route.abort())
    page.goto(r.base + address)
    again = page.get_by_role("button", name="Try again")
    again.wait_for(timeout=60000)
    page.unroute(ARTICLE)
    r.follow(again, EXAMPLE)
    r.example("Try again")


def figure(r):
    """Back from a figure can't leave a slider that nobody can see in use."""
    page, check = r.page, r.check
    ready = "#figure-2 input[type=range]"
    r.open(CRITERIA, ready)
    link = page.locator("nav[aria-label='Interactive figures'] a").nth(1)
    href = link.get_attribute("href")
    y = r.follow(link)
    now = r.active()
    check(now["tag"] == "FIGURE" and -1 <= now["top"] <= 60, f"the jump has focus on {now}")
    name = "Gain in fit"
    slider = page.locator(href).get_by_role("slider", name=name)
    slider.focus()
    page.keyboard.press("ArrowUp")
    before = value(page.locator(href), name)
    r.shoot("slider")
    r.back()
    r.returned(y, href, "Back")
    r.shoot("back")
    page.keyboard.press("ArrowDown")
    r.still()
    check(value(page.locator(href), name) == before, f"ArrowDown after Back changed {name}")
    check(page.evaluate("scrollY") > y, "ArrowDown after Back didn't scroll")
    page.go_forward()
    r.still()
    now = r.active()
    check(now["seen"] and now["tag"] == "FIGURE", f"Forward has focus on {now}")
    check(value(page.locator(href), name) == before, f"Forward changed {name}")


def tabs(r):
    """A code tab changes the address in place, and the theme still reaches the code."""
    page, check = r.page, r.check
    r.open(LANGUAGES, "[role=tab]")
    group = page.locator("[data-slot=tabs]:has([role=tab] + [role=tab])").first
    tab, code = group.get_by_role("tab"), group.locator("pre code")
    first, second = code.inner_text(), tab.nth(1)
    second.scroll_into_view_if_needed()
    r.still()
    y, length = page.evaluate("[scrollY, history.length]")
    second.click()
    page.wait_for_function("location.search.includes('lang')")
    r.still()
    check(second.get_attribute("aria-selected") == "true", "the second tab isn't selected")
    other = code.inner_text()
    check(other != first, "the second tab shows the first one's code")
    now = page.evaluate("[scrollY, history.length]")
    check(now == [y, length], f"a code tab went from {[y, length]} to {now} in scroll and history")

    # The text of the code comes from the theme, not from a CSS variable.
    ink = "el => getComputedStyle(el).color"
    light = MODES[r.mode][2] == "light"
    before = code.evaluate(ink)
    page.emulate_media(color_scheme="dark" if light else "light")
    page.wait_for_function(f"document.documentElement.dataset.theme === '{'dark' if light else 'light'}'")
    settle(page)
    check(code.evaluate(ink) != before, f"the code is still {before} in the other theme")
    check(code.inner_text() == other, "the theme changed the code that is shown")
    tab.first.click()
    page.wait_for_function("!location.search.includes('lang')")
    r.still()
    check(code.inner_text() == first, "the first tab doesn't bring its code back")


def search(r):
    """A search from deep in a post, and Back to a result."""
    page, check = r.page, r.check
    r.open(XGBOOST, ".prose h3:has-text('Conclusion')")
    page.keyboard.press("End")
    r.still()
    page.keyboard.press("Control+k")
    page.locator("[cmdk-input]").fill("learning")
    page.get_by_role("option", name="Search everything").wait_for()
    page.keyboard.press("End")
    page.keyboard.press("Enter")
    r.arrive("main li a")
    now = r.active()
    first = page.locator("main li a").first.evaluate("el => el.getBoundingClientRect().top")
    check(now["y"] == 0 and 0 < first < page.viewport_size["height"], f"search opens at {now['y']}, first result {first}")
    r.shoot("opens")

    row = page.locator("main li a").nth(6)
    href, following = row.get_attribute("href"), page.locator("main li a").nth(7).get_attribute("href")
    y = r.follow(row, "article h1")
    check(page.evaluate("scrollY") == 0, "a result doesn't open at its title")
    r.back("main li a")
    check(page.get_by_role("searchbox").input_value() == "learning", "Back lost the query")
    r.returned(y, href, "Back")
    r.shoot("back")
    now = r.tab()
    check(now["href"] == following and now["seen"], f"Tab after Back went to {now}, not {following}")

    # Editing the query replaces the address and moves nothing.
    box = page.get_by_role("searchbox")
    box.focus()
    page.evaluate("scrollTo({ top: 40, behavior: 'instant' })")
    page.keyboard.press("End")
    page.keyboard.type(" trees")
    page.wait_for_url("**/search?q=learning+trees")
    r.still()
    check(box.evaluate("el => el === document.activeElement"), "typing lost the focus")
    check(page.evaluate("scrollY") == 40, f"typing scrolled to {page.evaluate('scrollY')}")


def suggested(r):
    """A suggested search replaces the one that found nothing, and Back returns to it."""
    page, check = r.page, r.check
    links = "nav[aria-label='Suggested searches'] a"
    r.open("/search?q=zzqxv", links)
    link = page.locator(links).nth(1)
    href, name = link.get_attribute("href"), link.inner_text()
    y = r.follow(link, "main li a")
    check(page.url == r.base + href, f"the suggestion opened {page.url}")
    check(page.get_by_role("searchbox").input_value() == name, f"the field doesn't say {name}")
    now = r.active()
    check(now["y"] == 0 and now["seen"], f"the suggested search has focus on {now}")
    check(page.locator("main [role=status]").evaluate("el => el === document.activeElement"), f"focus is on {now}")
    first = page.locator("main li a").first.get_attribute("href")
    now = r.tab()
    check(now["href"] == first and now["seen"], f"Tab after a suggestion went to {now}, not {first}")

    row = page.locator("main li a").nth(3)
    result = row.get_attribute("href")
    at = r.follow(row, "article h1")
    r.back("main li a")
    r.returned(at, result, "Back to the suggested search")
    r.back(links)
    check(page.get_by_role("searchbox").input_value() == "zzqxv", "Back lost the query that found nothing")
    r.returned(y, href, "Back to the suggestions")
    r.shoot("back")


def again(r):
    """Choosing the page that is already open starts it from the top."""
    page, check = r.page, r.check

    def choose(query, option, closing=None):
        """Pick an option in the search box. `closing` runs while it fades out."""
        if closing:
            page.add_style_tag(
                content="[data-slot=dialog-content][data-state=closed] { animation: 1.5s linear fade-away !important }"
                "@keyframes fade-away { to { opacity: 0 } }"
            )
        count = page.evaluate("history.length")
        page.keyboard.press("Control+k")
        page.locator("[cmdk-input]").fill(query)
        page.get_by_role("option", name=option).first.click()
        page.wait_for_function("(count) => history.length > count", arg=count)
        if closing:
            page.wait_for_function("scrollY === 0")
            settle(page)
            check(page.locator("[cmdk-input]").count() == 1, "the search box has already gone, so this proves nothing")
            closing()
        page.locator("[cmdk-input]").wait_for(state="detached")
        r.still()

    def starts(what):
        now = r.active()
        check(now["y"] == 0, f"{what} starts at {now['y']}")
        check(now["seen"] or now["tag"] == "BODY", f"{what} has focus on {now}")
        # Focus left on the old row would show only now. On a narrow screen the
        # next link can be below the fold.
        following = page.evaluate(NEXT)
        now = r.tab()
        near = now["href"] == following if following else now["y"] < 200
        check(near and now["seen"], f"Tab in {what} went to {now}, not {following}")

    r.open("/search?q=learning", "main li a")
    page.locator("main li a").last.focus()
    r.still()
    check(page.evaluate("scrollY") > 500, "the last result is near the top, so this proves nothing")
    choose("learning", "Search everything")
    check(page.url.endswith("/search?q=learning"), f"the same search opened {page.url}")
    starts("the same search")

    # Any key can be pressed while the search box is still fading out.
    row = page.locator("main li a").last
    row.focus()
    r.still()
    choose("learning", "Search everything", lambda: page.keyboard.press("Shift"))
    starts("the same search, with Shift pressed as the box closes,")

    # What the reader moves to while it fades out keeps the focus.
    row.focus()
    r.still()
    box = page.get_by_role("searchbox")
    choose("learning", "Search everything", box.focus)
    check(box.evaluate("el => el === document.activeElement"), f"the chosen field lost the focus to {r.active()}")

    # Closing the search box without going anywhere returns to the same place.
    row.focus()
    r.still()
    y, href = page.evaluate("scrollY"), row.get_attribute("href")
    page.keyboard.press("Control+k")
    page.locator("[cmdk-input]").wait_for()
    page.keyboard.press("Escape")
    page.locator("[cmdk-input]").wait_for(state="detached")
    r.still()
    r.returned(y, href, "Escape")

    r.open(XGBOOST, EXAMPLE)
    r.follow(page.locator("a[href='#python-example']"))
    choose("xgboost", re.compile("Mathematical Foundations of XGBoost"))
    check(page.url == r.base + XGBOOST, f"the same article opened {page.url}")
    starts("the same article")

    # A slider that is out of sight can't get the arrow keys back either.
    r.open(CRITERIA, "#figure-2 input[type=range]")
    name = "Gain in fit"
    page.locator("#figure-2").get_by_role("slider", name=name).focus()
    r.still()
    check(page.evaluate("scrollY") > 500, "the slider is near the top, so this proves nothing")
    before = value(page.locator("#figure-2"), name)
    choose("akaike", re.compile("Akaike"), lambda: page.keyboard.press("Shift"))
    page.keyboard.press("ArrowDown")
    r.still()
    check(value(page.locator("#figure-2"), name) == before, f"ArrowDown changed {name} out of sight")


def archive(r):
    """Paging, Back to a row, and the link that returns to it."""
    page, check = r.page, r.check
    rows = page.locator("main li a")
    r.open("/blog", "main li a")
    r.follow(page.get_by_role("link", name="Next"), "nav:has-text('2 / 3')")
    now = r.active()
    check(now["y"] == 0 and now["href"] == rows.first.get_attribute("href"), f"page 2 opens at {now}")
    row = rows.nth(8)
    href, following = row.get_attribute("href"), rows.nth(9).get_attribute("href")
    y = r.follow(row, "article h1")
    check(page.evaluate("scrollY") == 0, "a post doesn't open at its title")
    # The next link can be below the fold on a narrow screen.
    now = r.tab()
    check(now["tag"] == "A" and now["seen"], f"Tab in a new post went to {now}")
    r.back("main li a")
    r.returned(y, href, "Back")
    r.shoot("back")
    now = r.tab()
    check(now["href"] == following and now["seen"], f"Tab after Back went to {now}, not {following}")

    # Reloading the post leaves the list's position in storage.
    r.follow(row, "article h1")
    page.reload()
    r.arrive("article h1")
    r.back("main li a")
    now = r.active()
    check(now["href"] == href and now["seen"], f"Back after a reload has focus on {now}")

    r.follow(row, "article h1")
    r.follow(page.get_by_role("link", name="Back to Blog"), "main li a")
    now = r.active()
    check(page.url.endswith("/blog?page=2"), f"the return link opened {page.url}")
    check(now["href"] == href and now["seen"], f"the return link has focus on {now}")


def following(r):
    """The post suggested at the end of another, and the ways back from it."""
    page, check = r.page, r.check
    r.open("/blog/decision-trees", ".prose h3:has-text('Conclusion')")
    suggested = page.get_by_role("navigation", name="Read next").get_by_role("link")
    check(suggested.count() == 1, f"Read next has {suggested.count()} links")
    href = suggested.get_attribute("href")
    check(href == "/blog/random-forests", f"Decision Trees leads to {href}")
    if not r.touch:
        suggested.focus()
        now = r.tab()
        check("Back to Blog" in now["text"] and now["seen"], f"Tab after Read next went to {now}")
        now = r.tab(back=True)
        check(now["href"] == href and now["seen"], f"Shift+Tab to Read next went to {now}")
    suggested.scroll_into_view_if_needed()
    r.still()
    r.shoot("end")
    y = r.follow(suggested, "article h1:has-text('Random Forests')")
    check(page.url == f"{r.base}{href}", f"Read next opened {page.url}")
    check(page.evaluate("scrollY") == 0, "the next post doesn't open at its title")
    r.back(".prose h3:has-text('Conclusion')")
    r.returned(y, href, "Back")
    r.follow(page.get_by_role("link", name="Back to Blog"), "main li a")
    now = r.active()
    check(now["href"] == "/blog/decision-trees" and now["seen"], f"the return link has focus on {now}")

    # Large text can leave little room in the row on any screen.
    size = page.viewport_size
    r.open("/blog/linear-regression", ".prose h3:has-text('Conclusion')")
    for width, text in ((320, 16), (320, 32), (768, 32), (1280, 16)):
        page.set_viewport_size({"width": width, "height": 844})
        page.evaluate("(px) => { document.documentElement.style.fontSize = px + 'px' }", text)
        r.still()
        outside = page.get_by_role("navigation", name="Read next").evaluate(
            "nav => [...nav.querySelectorAll('h2, h3, time, p, svg')].filter((el) => {"
            "  const range = document.createRange(); range.selectNodeContents(el);"
            "  return [el.getBoundingClientRect(), ...range.getClientRects()].some((b) => b.width && (b.left < -0.5 || b.right > innerWidth + 0.5));"
            "}).map((el) => el.tagName)"
        )
        check(not outside, f"{outside} in Read next leave the screen at {width}px with {text}px text")
    page.set_viewport_size(size)

    r.open("/blog/xgboost", EXAMPLE)
    check(not page.get_by_role("navigation", name="Read next").count(), "XGBoost has no next step but shows one")


def latest(r):
    """Back returns to where a list was last left, not to a row opened before."""
    page, check = r.page, r.check
    rows = page.locator("main li a")
    r.open("/blog?page=2", "main li a")
    row = rows.nth(8)
    href = row.get_attribute("href")
    r.follow(row, "article h1")
    r.back("main li a")
    if r.name == "chrome" and not r.touch:
        # Opening it in another tab isn't leaving either.
        with page.context.expect_page() as other:
            row.click(modifiers=["ControlOrMeta"])
        other.value.close()
        page.bring_to_front()
    page.keyboard.press("Home")
    r.still()
    check(page.evaluate("scrollY") == 0, "Home didn't scroll to the top")
    check(not r.active()["seen"], "the row is still on screen, so this proves nothing")
    page.go_forward()
    r.arrive("article h1")
    r.back("main li a")
    now = r.active()
    check(now["y"] == 0 and now["href"] != href, f"Back went to an old row: {now}")


def wider(r):
    """Back in a wider window, where the list is too short to scroll as far."""
    page, check = r.page, r.check
    size = page.viewport_size
    page.set_viewport_size({"width": 320, "height": 700})
    r.open("/blog?page=2", "main li a")
    row = page.locator("main li a").nth(9)
    href = row.get_attribute("href")
    y = r.follow(row, "article h1")
    page.set_viewport_size({"width": 1366, "height": 768})
    r.still()
    r.back("main li a")
    most = page.evaluate("document.documentElement.scrollHeight - innerHeight")
    check(most < y, f"the page still scrolls to {y}, so this proves nothing")
    now = r.active()
    check(now["href"] == href and now["seen"], f"Back in a wider window has focus on {now}")
    r.shoot("back")
    page.wait_for_timeout(300)
    check(r.active()["y"] == now["y"], "the page kept moving after Back")

    # Once the reader moves, a new layout doesn't bring the row back.
    page.keyboard.press("Home")
    r.still()
    page.set_viewport_size({"width": 1000, "height": 768})
    r.still()
    check(page.evaluate("scrollY") == 0, "a new layout moved a reader who had scrolled")
    page.set_viewport_size(size)


TRIPS = (section, slow, figure, tabs, search, suggested, again, archive, following, latest, wider)


def run(job):
    name, mode, trip, base, shots = job
    with sync_playwright() as p:
        browser = launch(p, name)
        reader = Reader(browser, name, base, mode, shots, trip.__name__)
        try:
            trip(reader)
        except Exception as error:  # Report it with the other failures.
            stopped(reader.check, error)
        reader.check.finish()
        browser.close()
    check = reader.check
    return check.name, check.passed, check.failed


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", choices=["chrome", "webkit"])
    parser.add_argument("--page", choices=[trip.__name__ for trip in TRIPS])
    parser.add_argument("--url")
    parser.add_argument("--shots")
    args = parser.parse_args()
    if args.shots:
        Path(args.shots).mkdir(parents=True, exist_ok=True)
    browsers = [args.browser] if args.browser else ["chrome", "webkit"]
    trips = [trip for trip in TRIPS if args.page in (None, trip.__name__)]
    server = None if args.url else serve()
    base = args.url or f"http://localhost:{PORT}"
    jobs = [(b, m, trip, base, args.shots) for trip in trips for m in MODES for b in browsers]
    try:
        with ProcessPoolExecutor(workers(int(os.environ.get("WORKERS", 4)))) as pool:
            bad = report(pool.map(run, jobs))
    finally:
        if server:
            server.terminate()
    sys.exit(bool(bad))


if __name__ == "__main__":
    main()
