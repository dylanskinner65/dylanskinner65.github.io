"""The figure checks for the posts, run by figures.py.

Each post gets the same checks of its labels, sizes, motion and links, then its
own checks of what the reader can do. Post.end() fails if any figure with
controls was never operated, or if nothing used the keyboard and a pointer.
"""

import io
import math
from pathlib import Path

from PIL import Image
from playwright.sync_api import TimeoutError

from figures import (
    BLOCKS,
    CONTROLS,
    FRAMES,
    LABELS,
    MODES,
    OVER,
    POSTS,
    WIDE,
    Checks,
    Hand,
    at,
    drawing,
    open_page,
    painted,
    rotation,
    settle,
    shoot,
    sideways,
    sketches,
    steady,
    swipe,
    turns,
    used,
    value,
)

# Diagrams between paragraphs have no id, and one figure can hold several
# drawings, so number them all for the selectors below.
NUMBER = """() => {
  document.querySelectorAll('.prose figure:not([id]):has(svg[role=img])').forEach((el, i) => { el.id = `figure-${101 + i}` });
  return [...document.querySelectorAll('figure[id^=figure-]')].map((figure) => {
    const drawings = [...figure.querySelectorAll('svg[role=img]')].map((svg) => svg.parentElement);
    drawings.forEach((el, i) => { el.dataset.drawing = i });
    return [+figure.id.slice(7), drawings.map((el) => el.querySelectorAll('.plot-label').length)];
  });
}"""


# Browsers leave MathML out of a button's name, so "6 bins" would be read "bins".
UNSPOKEN = """(root) => [...document.querySelectorAll(`${root} :is(button, a)`)]
  .filter((el) => el.querySelector('.katex') && !el.ariaLabel)
  .map((el) => el.textContent)"""

# CSS motion still running inside a figure for a reader who asked for none.
MOVING = """() => matchMedia('(prefers-reduced-motion: reduce)').matches ? document.getAnimations()
  .filter((a) => a.playState === 'running' && a.effect.target.closest('figure'))
  .map((a) => a.effect.target.className) : []"""


class Post:
    """A post in one browser and mode, with its figures checked and numbered."""

    def __init__(self, browser, name, base, mode, shots, slug):
        self.check = Checks(f"{name} {mode} {slug}", shots)
        self.mode, self.name, self.shots, self.slug = mode, name, shots, slug
        self.count = figures = POSTS[f"blog/{slug}"]["figures"]
        _, self.touch, _, layout, zoom, _ = MODES[mode]
        self.zoomed = layout is not None or zoom != 1
        # A mouse stops on whole screen pixels, which are 3 units when fitted.
        self.slack = 1 if zoom >= 1 else 2
        ready = f"#figure-{figures} :is(svg[role=img], fieldset)"
        self.page = open_page(browser, f"{base}/blog/{slug}", mode, self.check, ready)
        self.page.wait_for_function(
            "() => !document.querySelector('[role=status]')?.textContent.includes('Loading interactive')"
        )

    def figure(self, n):
        return self.page.locator(f"#figure-{n}")

    def button(self, n, text, exact=True):
        return self.figure(n).get_by_role("button", name=text, exact=exact)

    def caption(self, n):
        """The words of the caption, with each number once."""
        return self.figure(n).locator("[aria-atomic]").evaluate(
            "el => { const copy = el.cloneNode(true);"
            "copy.querySelectorAll('.katex-mathml').forEach((m) => m.remove()); return copy.textContent }"
        )

    def label(self, n, nth=0):
        return self.figure(n).locator("svg[role=img]").nth(nth).get_attribute("aria-label")

    def value(self, n, name):
        return value(self.figure(n), name)

    def slider(self, n, name):
        return self.figure(n).get_by_role("slider", name=name, exact=True)

    def press(self, n, x, y, nth=0):
        """Press a drawing at two fractions of its size."""
        self.page.evaluate(NUMBER)
        box = drawing(self.page, n, f'[data-drawing="{nth}"]')
        spot = at(box, box["vw"] * x, box["vh"] * y)
        (self.page.touchscreen.tap if self.touch else self.page.mouse.click)(*spot)
        settle(self.page)
        return box

    def look(self, when, least=None):
        """Every label, control and width, in the state the page is in now."""
        page, check = self.page, self.check
        for n, drawings in page.evaluate(NUMBER):
            count, bad = page.evaluate(LABELS, f"#figure-{n}")
            check(not bad, f"figure {n} labels {when} {bad}")
            if least:
                check(count >= least.get(n, 0), f"figure {n} has {count} labels")
            for i, labels in enumerate(drawings):
                if labels:
                    bad = painted(page, n, f'[data-drawing="{i}"]')
                    check(not bad, f"figure {n} drawing {i} {when} {bad}")
            small = page.evaluate(CONTROLS, f"#figure-{n}")
            check(not small, f"figure {n} small targets {when} {small}")
            unspoken = page.evaluate(UNSPOKEN, f"#figure-{n}")
            check(not unspoken, f"figure {n} names without their numbers {when} {unspoken}")
        if not self.zoomed:
            wide = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(wide <= 0, f"page is {wide}px too wide {when}")

        moving = page.evaluate(MOVING)
        check(not moving, f"motion for a reader who asked for none {when} {moving}")

    def tap(self, button):
        """Press a button with whatever this mode has."""
        button.tap() if self.touch else button.click()
        settle(self.page)

    def jumps(self, n, button, what):
        """Without motion, a drawing goes straight to its result."""
        self.page.emulate_media(reduced_motion="reduce")
        read = lambda: self.figure(n).locator("svg[role=img]").first.evaluate("el => el.innerHTML")
        before = read()
        self.tap(button)
        first = read()
        self.page.wait_for_timeout(120)
        self.check(first != before and read() == first, f"without motion, {what} still moved")

    def scroll_past(self, n, read, what):
        """A finger that scrolls past a drawing leaves it alone."""
        if not (self.touch and self.name == "chrome"):
            return
        box = drawing(self.page, n)
        before = read()
        swipe(self.page, *at(box, box["vw"] * 0.6, box["vh"] * 0.75), -112)
        self.check(read() == before, f"scrolling changed {what}")

    def start(self, least):
        self.look("at first", least)
        shoot(self.page, self.shots, self.name, self.slug, self.mode, self.count)

    def end(self):
        self.look("after changes")
        if self.shots:
            for n in range(1, self.count + 1):
                self.figure(n).screenshot(
                    path=str(Path(self.shots) / f"{self.slug}-fig{n}-changed-{self.mode}-{self.name}.png")
                )
        sideways(self.page, self.check)
        if not self.zoomed:
            sketches(self.page, self.check)
        used(self.page, self.check, self.touch, self.count)
        return self.check


def descent(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "gradient-descent")
    page, check = post.page, post.check
    post.start({1: 1, 3: 9})

    # Figure 1: turn the surface by pointer and by key, then look from above.
    turning = [] if MODES[mode][5] == "reduce" else [1]
    check(check.turning == turning, f"figures {check.turning} turned by themselves, not {turning}")
    rotation(page, check, name, 1, "Rotate surface", (197, 30), tilts=False)
    # The run and the surface each play and pause alone.
    page.emulate_media(reduced_motion="no-preference")
    drawing(page, 1)
    step = lambda: post.value(1, "Step")
    marks = lambda: page.locator("#figure-1 svg[role=img]").inner_html()
    post.button(1, "Play").click()
    page.wait_for_function("document.querySelector('#figure-1 input[aria-label=Step]').value > 2")
    check(not turns(page, 1), "Play started the rotation")
    post.button(1, "Resume rotation").click()
    before = step()
    check(turns(page, 1) and step() > before, "the run and the surface can't move together")
    post.button(1, "Pause", exact=True).click()
    held, drawn = step(), marks()
    check(turns(page, 1) and step() == held, "Pause stopped the surface, or not the run")
    check(marks() != drawn, "the path didn't turn with the surface")
    size = lambda: post.figure(1).evaluate("el => el.offsetHeight")
    tall = size()
    post.button(1, "Contours").click()
    check(page.evaluate(FRAMES) == 0, "the hidden surface went on turning")
    check(size() == tall, f"the contours are {size() - tall}px taller")
    post.button(1, "Surface").click()
    check(turns(page, 1), "the surface didn't carry on")
    post.button(1, "Pause rotation").click()
    page.emulate_media(reduced_motion=MODES[mode][5])
    post.button(1, "Contours").click()
    check("contour map" in post.label(1), f"contours say {post.label(1)}")
    post.slider(1, "Step size alpha").fill("2")
    post.slider(1, "Step").fill("60")
    check("60" in page.locator("#figure-1 .plot-label").inner_text(), "the step label didn't follow")

    # Figure 2: play, pause, and skip the motion when it isn't wanted.
    page.emulate_media(reduced_motion="no-preference")
    step = lambda: post.value(2, "Step")
    post.button(2, "Play").click()
    page.wait_for_function("document.querySelector('#figure-2 input[aria-label=Step]').value > 2")
    live = post.figure(2).locator("[aria-atomic]").get_attribute("aria-live")
    check(live == "off", f"the caption is {live} while playing")
    post.button(2, "Pause").click()
    held = step()
    page.wait_for_timeout(200)
    check(step() == held, "it kept playing after Pause")
    post.button(2, "Next step").click()
    check(step() == held + 1, "next step")
    page.emulate_media(reduced_motion="reduce")
    post.button(2, "Play").click()
    check(step() == 180, f"without motion, Play went to {step()}")
    check(post.button(2, "Replay").count() == 1, "no Replay at the end")
    page.emulate_media(reduced_motion="no-preference")
    post.slider(2, "Momentum beta").fill("0")
    check("identical" in post.caption(2), f"caption at zero momentum: {post.caption(2)}")

    # Figure 3: press the lower plot for a step, and hide a method.
    box = post.press(3, 0.5, 0.4, nth=1)
    got, want = post.value(3, "Step"), 180 * (box["vw"] / 2 - 30) / (box["vw"] - 48)
    check(abs(got - want) <= 2, f"pressed step {want:.0f} of the loss plot, got {got}")
    paths = lambda: page.locator("#figure-3 svg[role=img]").first.locator("g").count()
    before = paths()
    nesterov = post.button(3, "Nesterov", exact=False)
    nesterov.click()
    check(nesterov.get_attribute("aria-pressed") == "false" and paths() == before - 1, "Nesterov didn't hide")
    post.button(3, "-6.1").click()
    check(post.button(3, "-6.1").get_attribute("aria-pressed") == "true", "the start didn't change")
    return post.end()


def kde(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "kernel-density-estimation")
    page, check = post.page, post.check
    post.start({1: 12, 2: 11, 3: 13})

    # Figure 1: the tooltip stays inside at both ends, for few bins and many.
    tip = page.locator("#figure-1 [data-plot-tooltip]")
    inspector = post.slider(1, "Inspect bin")
    for preset in ("6 bins", "48 bins"):
        post.button(1, preset).click()
        check(post.value(1, "Number of bins") == int(preset.split()[0]), f"{preset} preset")
        for key in ("Home", "End"):
            inspector.press(key)
            over = tip.evaluate(OVER)
            check(over <= 1, f"tooltip is {over:.1f}px outside at {key} of {preset}")
        check("observation" in inspector.get_attribute("aria-valuetext"), "spoken bin")
    inspector.evaluate("el => el.blur()")
    check(tip.count() == 0, "tooltip stayed after blur")
    post.press(1, 0.5, 0.5)
    check(tip.count() == 1, "a press didn't select a bin")
    post.scroll_past(1, tip.all_inner_texts, "the selected bin")
    post.button(1, "Original · 14").click()

    # Figure 2: move an observation, and only sideways with a finger.
    where = lambda n: post.value(2, f"Observation {n}")
    point = post.slider(2, "Observation 4").locator("..")
    size = point.evaluate("el => Math.min(el.offsetWidth, el.offsetHeight)")
    check(size >= 44, f"point is {size}px")

    def middle():
        drawing(page, 2)
        return point.evaluate(
            "el => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }"
        )

    x, y = middle()
    if not post.touch:
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x - 24, y, steps=4)
        page.mouse.up()
        check(where(4) < 6.8, "the mouse didn't move the point")
    elif name == "chrome":
        hand = Hand(page)
        hand.down(0, x, y)
        hand.move({0: (-30, 0)})
        hand.up(0)
        moved = where(4)
        check(moved < 6.8, "a finger didn't move the point")
        swipe(page, *middle(), -112)
        check(where(4) == moved, "scrolling moved the point")
    check(where(3) == 3.15, "another point moved too")
    post.button(2, "Reset points").click()
    for key, want in (("ArrowRight", 6.9), ("Shift+ArrowLeft", 6.89)):
        post.slider(2, "Observation 4").press(key)
        check(where(4) == want, f"{key} moved the point to {where(4)}")
    points = page.locator("#figure-2 input[aria-label^=Observation]")
    post.button(2, "Add point").click()
    check(points.count() == 6, f"{points.count()} points after adding one")
    post.button(2, "Start with one").click()
    check(points.count() == 1, f"{points.count()} points after starting over")
    post.button(2, "Reset points").click()

    # Figure 3: every kernel, with and without the histogram.
    for kernel in ("Uniform", "Triangular", "Epanechnikov"):
        post.button(3, kernel).click()
        check(post.label(3).startswith(kernel), f"{kernel} says {post.label(3)}")
    post.button(3, "Bandwidth 3").click()
    check(post.value(3, "Bandwidth") == 3, "bandwidth preset")
    before = post.label(3)
    post.figure(3).get_by_role("checkbox", name="Histogram").click()
    check(post.label(3) != before, "the histogram didn't hide")
    return post.end()


def trees(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "decision-trees")
    page, check = post.page, post.check
    diagrams = {101: 6, 102: 7, 103: 8, 104: 18, 105: 18, 106: 18, 107: 18, 108: 2, 109: 22, 110: 22, 111: 22, 112: 3}
    post.start({1: 17, 2: 8, **diagrams})

    # The diagram that sorts one patient at a time.
    post.button(104, "Restart").click()
    check(" 0 of 6" in post.label(104), f"restart says {post.label(104)}")
    post.button(104, "Add patient 1").click()
    page.wait_for_timeout(100)
    check(" 1 of 6" in post.label(104), f"step says {post.label(104)}")
    page.wait_for_timeout(1000)
    post.jumps(104, post.button(104, "Add patient 2"), "sorting a patient")

    # Figure 1: each split, each question, and one patient's path.
    for question, impurity in (("Male", "0.333"), ("Smokes", "0.417"), ("Chest pain", "0.222")):
        bar = post.button(1, f"{question}, weighted Gini {impurity}")
        bar.click()
        check(bar.get_attribute("aria-pressed") == "true", f"{question} isn't chosen")
        check(post.label(1).startswith(question), f"{question} says {post.label(1)}")
    patient = post.button(1, "Patient 3", exact=False)
    patient.click()
    check(patient.get_attribute("aria-pressed") == "true", "patient 3 isn't pinned")
    post.button(1, "Second split").click()
    check(post.figure(1).locator("button[aria-label*='weighted Gini']").count() == 3, "second split choices")

    # Figure 2: choose a patient. The arrows stop at both ends.
    for n in (1, 7, 4):
        post.button(2, f"Patient {n}").press("Enter")
        check(post.label(2).startswith(f"Patient {n}:"), f"patient {n} says {post.label(2)}")
    post.jumps(2, post.button(2, "Patient 6"), "following a patient")
    # The smallest phones need the arrows' room for the patients.
    arrows = (("Next patient", 7), ("Previous patient", 1))
    for step, stop in arrows if mode != "small-phone" else ():
        arrow = post.button(2, step)
        for _ in range(7):
            arrow.press("Enter")
        check(post.label(2).startswith(f"Patient {stop}:"), f"{step} ends at {post.label(2)}")
        check(arrow.get_attribute("aria-disabled") == "true", f"{step} goes past the end")
        check(arrow.evaluate("el => el === document.activeElement"), f"{step} lost focus")

    # Figure 3: a deeper tree fits the training data better.
    fit = lambda: float(post.label(3).split("Training accuracy ")[1].split("%")[0])
    before = fit()
    post.slider(3, "Max depth").fill("8")
    check(fit() > before, f"depth 8 fits {fit()}%, depth 4 fits {before}%")
    post.slider(3, "Min. per leaf").fill("15")
    check(fit() < before, f"15 per leaf fits {fit()}%")
    post.button(3, "Test").click()
    check("test examples" in post.label(3), f"test data says {post.label(3)}")
    return post.end()


def forests(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "random-forests")
    page, check = post.page, post.check
    post.start({1: 15, 2: 12, 3: 7, 5: 11})

    # Figure 1: take draws away and put them back.
    draws = lambda: post.label(1).split("in order")[-1].count(",") if "in order" in post.label(1) else 0
    before = draws()
    post.button(1, "Back one draw").click()
    page.wait_for_timeout(100)
    check(draws() == before - 1, f"back one draw says {post.label(1)}")

    # Figure 2: another tree, and another question in it.
    post.button(2, "Tree 3").click()
    check(post.label(2).startswith("Tree 3."), f"tree 3 says {post.label(2)}")
    post.button(2, "Tree 1").click()
    before = post.caption(2)
    post.button(2, "Chest pain?").click()
    check(post.caption(2) != before, "another question kept the caption")

    # Figure 3: a vote fewer.
    votes = lambda: post.label(3).count(" votes ")
    before = votes()
    post.button(3, "Remove a vote").click()
    page.wait_for_timeout(100)
    check(votes() == before - 1, f"removing a vote says {post.label(3)}")

    # Figure 4: another patient.
    before = post.caption(4)
    row = post.button(4, "Patient 1", exact=False)
    row.click()
    check(post.caption(4) != before and row.get_attribute("aria-pressed") == "true", "patient 1 isn't chosen")

    # Figure 5: press the plot, then page through the mistakes.
    post.press(5, 0.5, 0.5)
    got = post.value(5, "Trees")
    check(42 <= got <= 60, f"pressed the middle, got {got} trees")
    post.scroll_past(5, lambda: post.value(5, "Trees"), "the number of trees")
    post.slider(5, "Trees").press("ArrowRight")
    check(post.value(5, "Trees") == got + 1, f"arrow key went from {got} to {post.value(5, 'Trees')} trees")
    post.slider(5, "Trees").fill("1")
    digits = lambda: post.figure(5).locator("svg[aria-label^=Handwritten]").evaluate_all(
        "els => els.map((el) => el.ariaLabel).join()"
    )
    before = digits()
    post.button(5, "More mistakes").click()
    check(digits() != before, "the same mistakes again")

    # A new forest is shared by the figures.
    before = post.label(3)
    post.button(4, "New forest").click()
    page.wait_for_timeout(100)
    check(post.label(3) != before, "the vote kept the old forest")
    return post.end()


def boosting(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "gradient-boosting")
    page, check = post.page, post.check
    post.start({1: 10, 2: 18, 3: 18, 4: 11})

    # Figure 1: choose an observation by pointer, then by keyboard.
    chosen = lambda: post.label(1).split(",")[0]
    inspector = post.slider(1, "Inspect an observation")
    post.press(1, 0.5, 0.5)
    got = post.value(1, "Inspect an observation")
    check(8 <= got <= 11, f"pressed the middle, got observation {got}")
    post.scroll_past(1, chosen, "the observation")
    for key, point in (("End", 18), ("Home", 1)):
        inspector.press(key)
        check(chosen() == f"Point {point}", f"{key} chose {chosen()}")
    post.button(1, "Fit residuals").click()
    check(post.button(1, "Fit residuals").get_attribute("aria-pressed") == "true", "fit residuals")

    # Figure 2: add trees one at a time, or press the lower plot for a round.
    rounds = lambda n: post.value(n, "Boosting round")
    before = rounds(2)
    post.button(2, "Add tree").click()
    check(rounds(2) == before + 1, "add tree")
    post.press(2, 0.5, 0.5, nth=1)
    check(9 <= rounds(2) <= 11, f"pressed round 10, got {rounds(2)}")

    # Figure 3: each learning rate, through to the last round.
    post.slider(3, "Boosting round").fill("20")
    for rate in ("0.1", "0.3", "1.0"):
        option = post.button(3, f"Learning rate {rate}")
        option.click()
        check(option.get_attribute("aria-pressed") == "true", f"learning rate {rate}")
    check("20" in post.caption(3), f"last round says {post.caption(3)}")

    # Figure 4: the stumps in turn.
    post.button(4, "Next stump").click()
    check(post.label(4).startswith("Round 2."), f"next stump says {post.label(4)}")

    # Figure 5: the other comparison.
    before = post.caption(5)
    post.button(5, "Training time").click()
    check(post.caption(5) != before, "training time kept the caption")
    return post.end()


def spiral(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "prime-spiral")
    page, check = post.page, post.check
    post.start({})
    zoom = lambda: post.value(1, "Zoom")
    words = lambda: post.label(1)
    check(words().startswith("25,000 of the first 25,000"), f"it opens on {words()}")

    def spot(prime, box, dx=0, dy=0):
        """Where a prime is at full zoom, after moving the view by some pixels."""
        unit = 60 / min(box["vw"], box["vh"])
        x, y = prime * math.cos(prime), prime * math.sin(prime)
        return at(box, box["vw"] / 2 + x / unit + dx, box["vh"] / 2 - y / unit + dy)

    def ink(x, y):
        """The contrast around a point, in a square a little wider than a dot."""
        box = drawing(page, 1)
        half = max(3, 6 * box["w"] / box["vw"])
        clip = {"x": x - half, "y": y - half, "width": 2 * half, "height": 2 * half}
        shot = Image.open(io.BytesIO(page.screenshot(clip=clip))).convert("RGB")
        return max(high - low for low, high in shot.getextrema())

    def finds(prime, what, dx=0, dy=0):
        """The dot is painted there, and pressing it says which prime it is."""
        page.mouse.move(5, 5)
        box = drawing(page, 1)
        where = spot(prime, box, dx, dy)
        check(ink(*where) > 60, f"{what}: no dot for {prime}")
        (page.touchscreen.tap if post.touch else page.mouse.click)(*where)
        settle(page)
        check(f"Prime {prime} is selected" in words(), f"{what}: pressed {prime}, got {words()}")
        return box

    # It zooms smoothly to the center, or at once without motion.
    page.emulate_media(reduced_motion="no-preference")
    post.button(1, "Center").click()
    page.wait_for_function("(() => { const z = +document.querySelector('#figure-1 input:not(.sr-only)').value; return z > 0 && z < 4 })()")
    page.wait_for_function("document.querySelector('#figure-1 input:not(.sr-only)').value === '4'")
    settle(page)
    box = finds(23, "zoomed in")
    check(ink(*at(box, box["vw"] / 2, box["vh"] * 0.04)) < 30, "ink where there is no prime")
    tip = page.locator("[data-plot-tooltip]").inner_text()
    check("23" in tip and "12.26" in tip and "19.46" in tip, f"the note says {tip}")
    finds(13, "zoomed in")
    page.emulate_media(reduced_motion="reduce")
    post.button(1, "All primes").click()
    check(zoom() == 0, f"without motion, zooming out stopped at {zoom()}")
    post.button(1, "20 spirals").click()
    check(zoom() == 2 and "20" in post.caption(1), f"20 spirals went to {zoom()}")
    if shots:
        post.figure(1).screenshot(path=str(Path(shots) / f"prime-spiral-fig1-spirals-{mode}-{name}.png"))
    post.button(1, "Center").click()

    # Drag any way with a mouse, or start sideways with a finger.
    box = drawing(page, 1)
    middle = at(box, box["vw"] / 2, box["vh"] / 2)
    if not post.touch:
        for dx, dy in ((0, 40), (50, -40)):
            page.mouse.move(*middle)
            page.mouse.down()
            page.mouse.move(*at(box, box["vw"] / 2 + dx, box["vh"] / 2 + dy), steps=5)
            page.mouse.up()
        finds(23, "after a drag", 50, 0)
        page.mouse.move(*spot(13, drawing(page, 1), 50, 0))
        settle(page)
        check("Prime 13 is selected" in words(), f"hover says {words()}")
        page.mouse.move(5, 5)
        settle(page)
        check("selected" not in words(), "the note stayed after the mouse left")
    elif name == "chrome":
        hand = Hand(page)
        hand.down(0, *middle)
        hand.move({0: (30, 4)})
        hand.move({0: (10, -34)})
        hand.up(0)
        finds(23, "after a finger's drag", 40, -30)
        post.scroll_past(1, words, "the spiral")
        finds(13, "after scrolling past", 40, -30)
        before = words()
        box = drawing(page, 1)
        hand.down(0, *at(box, box["vw"] * 0.4, box["vh"] * 0.5))
        hand.down(1, *at(box, box["vw"] * 0.6, box["vh"] * 0.5))
        hand.move({0: (-50, 0), 1: (50, 0)})
        check(page.evaluate("visualViewport.scale") > 1.1, "two fingers didn't zoom the page")
        hand.up(0)
        hand.up(1)
        check(words() == before and zoom() == 4, f"a pinch changed the spiral to {words()}")
        hand.cdp.send("Emulation.setPageScaleFactor", {"pageScaleFactor": 1})
        page.wait_for_timeout(100)
    check(page.locator("#figure-1 fieldset").last.evaluate("el => getComputedStyle(el).touchAction") == "pan-y pinch-zoom", "the spiral blocks scrolling")

    # The keys step through the primes, and the view follows.
    post.button(1, "Reset prime spiral").click()
    check(zoom() == 0 and words().startswith("25,000 of"), f"reset went to {words()}")
    post.button(1, "Center").click()
    keys = post.slider(1, "Inspect a prime")
    for key, prime in (("Home", "2"), ("ArrowRight", "3"), ("End", "287,117")):
        keys.press(key)
        settle(page)
        spoken = keys.get_attribute("aria-valuetext")
        check(spoken.startswith(f"Prime {prime}, at x "), f"{key} says {spoken}")
        check(f"Prime {prime} is selected" in words(), f"{key} shows {words()}")
    ring = page.locator("#figure-1 fieldset").last.evaluate("el => getComputedStyle(el).outlineStyle")
    check(ring == "solid", f"the spiral's focus ring is {ring}")
    post.button(1, "Center").click()
    keys.press("Home")
    keys.press("Shift+ArrowRight")
    keys.press("Shift+ArrowUp")
    settle(page)
    check("Prime 2 is selected" in words(), "moving the view changed the prime")
    eighth = min(box["vw"], box["vh"]) / 8
    finds(23, "after Shift and the arrows", -eighth, eighth)

    # Move into a gap between the primes, then zoom out or reset.
    claims = ("280", "20 spirals", "single primes")

    def lost():
        page.emulate_media(reduced_motion="reduce")
        post.button(1, "Center").click()
        for _ in range(40):
            keys.press("Shift+ArrowUp")
            settle(page)
            if words().startswith("None of"):
                break
        caption = post.caption(1)
        check(words().startswith("None of"), f"no gap above the center: {words()}")
        check("Zoom out or use Reset" in caption, f"an empty view says {caption}")
        check(not any(claim in caption for claim in claims), f"an empty view claims {caption}")
        check(post.figure(1).get_by_text("No primes here. Zoom out or reset.").is_visible(), "no hint in the empty drawing")
        check(post.figure(1).locator("[aria-atomic]").get_attribute("aria-live") == "polite", "the hint isn't read out")

    lost()
    if shots:
        post.figure(1).screenshot(path=str(Path(shots) / f"prime-spiral-empty-{mode}-{name}.png"))
    post.slider(1, "Zoom").fill("2")
    settle(page)
    check("20 spirals" in post.caption(1) and not words().startswith("None"), f"zooming out left {post.caption(1)}")
    lost()
    post.button(1, "Reset prime spiral").click()
    settle(page)
    check("280" in post.caption(1) and "Zoom out or" not in post.caption(1), f"reset left {post.caption(1)}")
    check(post.figure(1).get_by_text("No primes here").count() == 0, "reset left the hint")
    # Zooming back smoothly goes from the hint to the new caption, once.
    lost()
    page.emulate_media(reduced_motion="no-preference")
    page.evaluate("""() => { const el = document.querySelector('#figure-1 [aria-atomic]'); window.said = []; window.hints = 0;
      new MutationObserver((all) => { hints += all.flatMap((m) => [...m.addedNodes]).filter((n) => n.nodeName === 'text').length })
        .observe(document.querySelector('#figure-1 svg[role=img]'), { childList: true });
      new MutationObserver(() => { if (said.at(-1) !== el.textContent) said.push(el.textContent) }).observe(el, { childList: true, characterData: true, subtree: true }) }""")
    post.button(1, "All primes").click()
    page.wait_for_function("document.querySelector('#figure-1 input:not(.sr-only)').value === '0'")
    settle(page)
    said = page.evaluate("said")
    check(len(said) == 1 and "280" in said[0], f"zooming out went through {len(said)} captions")
    lost()
    page.emulate_media(reduced_motion="no-preference")
    page.evaluate("hints = 0")
    post.button(1, "Center").click()
    page.wait_for_function("document.querySelector('#figure-1 [aria-pressed=true]') && !document.querySelector('#figure-1 svg[role=img]').ariaLabel.startsWith('None')")
    page.wait_for_timeout(700)
    check(words().startswith("12") or words().startswith("13"), f"back at the center: {words()}")
    check(page.evaluate("hints") == 0, "the hint flashed on the way to the center")
    page.emulate_media(reduced_motion="reduce")

    # The slider zooms, and the ink follows the theme.
    slider = post.slider(1, "Zoom")
    slider.fill("3")
    check(slider.get_attribute("aria-valuetext") == "1,000 times", "the zoom isn't spoken")
    color = "() => { const el = document.querySelector('#figure-1 canvas'), all = el.getContext('2d').getImageData(0, 0, el.width, el.height).data; for (let i = 3; i < all.length; i += 4) if (all[i] > 200) return [...all.slice(i - 3, i)].join(); }"
    theme = page.evaluate("document.documentElement.dataset.theme")
    first = page.evaluate(color)
    page.evaluate("(theme) => { document.documentElement.dataset.theme = theme }", "light" if theme == "dark" else "dark")
    settle(page)
    check(first and page.evaluate(color) not in (first, None), "the dots kept the other theme's ink")
    page.evaluate("(theme) => { document.documentElement.dataset.theme = theme }", theme)

    # The original is a link away.
    link = post.figure(1).get_by_role("link", name="Open the original Plotly graph")
    check(link.evaluate("el => el.offsetHeight") >= 44, "the link to the original is small")
    reply = page.request.get(base + link.get_attribute("href"))
    check(reply.ok and "Prime Spiral (First 25000 Primes)" in reply.text(), "the original graph is missing")
    post.button(1, "Center").click()
    finds(13, "at the end")
    return post.end()


def xgboost(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "xgboost")
    page, check = post.page, post.check
    post.start({1: 10, 2: 13, 3: 12, 4: 14})

    # Figure 1: press a starting score, then step from it.
    post.press(1, 0.5, 0.5)
    got = post.value(1, "Starting score")
    check(abs(got - 0.25) <= 0.15, f"pressed the middle, got a score of {got}")
    post.slider(1, "Starting score").press("ArrowRight")
    check(post.value(1, "Starting score") > got, "arrow key on the score")
    post.scroll_past(1, lambda: post.value(1, "Starting score"), "the score")

    # Figure 2: press an update of -1, then see the loss for the other outcome.
    box = drawing(page, 2)
    left, right = 31, box["vw"] - 15
    target = at(box, left + (right - left) * 0.65 / 3.3, box["vh"] / 2)
    (page.touchscreen.tap if post.touch else page.mouse.click)(*target)
    got = post.value(2, "Proposed update")
    check(abs(got + 1) <= 0.05, f"pressed an update of -1, got {got}")
    before = post.label(2)
    post.tap(post.button(2, "Patient 4", exact=False))
    check(post.label(2) != before, "patient 4 kept the loss of patient 3")

    # Figure 3: another group, and a penalty that pulls its weight to zero.
    weight = lambda: float(post.label(3).split()[2].rstrip(".").replace("−", "-"))
    post.tap(post.button(3, "Chest pain"))
    before = weight()
    post.slider(3, "Weight penalty lambda").fill("5")
    check(0 < weight() < before, f"the penalty took the weight from {before} to {weight()}")

    # Figure 4: another tree and question, then a leaf cost no split can pay.
    post.tap(post.button(4, "Next tree"))
    male = post.button(4, "Male, net gain", exact=False)
    post.tap(male)
    check(male.get_attribute("aria-pressed") == "true" and post.label(4).startswith("Male?"), f"Male says {post.label(4)}")
    post.slider(4, "Extra leaf cost gamma").fill("1.5")
    check("Keep one leaf" in post.caption(4), f"caption at the highest cost: {post.caption(4)}")

    # Figure 5: the other comparison.
    before = post.caption(5)
    post.tap(post.button(5, "Training time"))
    check(post.caption(5) != before, "training time kept the caption")
    return post.end()


def selection(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "feature-selection-l1-aic")
    check = post.check
    post.start({1: 9, 2: 4, 3: 11, 4: 8})

    post.tap(post.button(1, "Horsepower"))
    check("Horsepower" in post.label(1), "feature choice did not update the fit")
    post.tap(post.button(1, "Model year"))
    check("0.58" in post.label(1), "wrong model year correlation")

    for variable, aic in [("Europe", "2057.09"), ("acceleration", "2055.75"), ("cylinders", "2056.19")]:
        post.tap(post.button(2, f"Drop {variable}"))
        check(aic in post.label(2), f"AIC after removing {variable}")
    post.tap(post.button(2, "Restore previous feature"))
    check("2055.75" in post.label(2), "previous did not restore cylinders")
    post.tap(post.button(2, "Drop cylinders"))
    check("2080.02" in post.label(2), "wrong final BIC")

    penalty = post.slider(3, "Lasso penalty")
    check(post.figure(3).locator("output").evaluate("el => el.scrollWidth <= el.clientWidth + 1"),
          "the six-digit BIC penalty overflows its output")
    check("7 nonzero" in post.label(3), "wrong BIC choice")
    penalty.press("Home")
    check("8 nonzero" in post.label(3), "zero penalty should retain every slope")
    penalty.press("End")
    check("0 nonzero" in post.label(3), "maximum penalty should leave only the mean")
    post.press(3, 0.55, 0.6)
    check("0 nonzero" not in post.label(3), "tap did not change the penalty")
    post.scroll_past(3, lambda: post.label(3), "penalty")
    post.tap(post.button(3, "Use BIC"))
    check("0.033225" in post.label(3), "failed to restore the exact BIC knot")

    for model, mse in [("All features", "13.19"), ("Stepwise", "12.98"), ("Lasso", "13.01")]:
        post.tap(post.button(4, model))
        check(mse in post.label(4), f"wrong paired MSE for {model}")
    return post.end()


def criteria(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "aic-bic")
    check = post.check
    post.start({1: 10, 2: 5, 3: 14})

    check(post.page.locator(".prose > .katex-display").evaluate_all(
        "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)"
    ), "display equation wider than the article")
    table = post.page.get_by_role("table", name="California housing observations")
    if post.touch:
        post.tap(post.page.get_by_role("button", name="Row 4", exact=True))
        check("3.422" in table.inner_text(), "last housing observation not shown")
    elif mode == "desktop":
        check(table.get_by_role("columnheader").count() == 6, "desktop needs all five observations")
    check(table.evaluate("el => el.scrollWidth <= el.parentElement.clientWidth + 1"),
          "housing table spills out of the column")

    post.tap(post.button(1, "Degree 4", exact=False))
    check("74.97" in post.label(1), "wrong quartic AIC")
    post.tap(post.button(1, "Reset to degree three"))
    check("73.05" in post.label(1), "reset did not restore the cubic")

    post.tap(post.button(2, "Show AIC tie"))
    check("threshold 2, Tied" in post.label(2), "AIC tie missed the threshold")
    post.tap(post.button(2, "Show BIC tie"))
    check("threshold 5.97, Tied" in post.label(2), "BIC tie missed the threshold")
    post.slider(2, "Gain in fit").press("ArrowRight")
    check(post.label(2).count("Add") == 2, "crossing BIC should favor both")
    post.slider(2, "Sample size").press("End")
    check("9.21, Leave out" in post.label(2), "sample size did not move BIC")
    post.press(2, .1, .5)
    check(post.label(2).count("Leave out") == 2, "pointer did not move the gain")
    post.scroll_past(2, lambda: post.label(2), "gain")

    post.tap(post.button(3, "BIC"))
    check("BIC" in post.label(3), "criterion did not change")
    post.tap(post.button(3, "Population"))
    check(post.label(3).endswith("rank 1"), "best subset should omit population")
    post.tap(post.button(3, "Restore all"))
    check(not post.label(3).endswith("rank 1"), "failed to restore full model")
    post.tap(post.button(3, "Show best"))
    return post.end()


def mle(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "mle")
    check, page = post.check, post.page
    post.start({2: 10, 3: 9, 4: 12, 5: 10})
    check(page.locator(".prose > .katex-display").evaluate_all(
        "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)"
    ), "display equation wider than the article")

    post.tap(post.button(1, "90% coin"))
    check("0.081" in post.figure(1).text_content(), "first tail should reverse the ranking")
    for _ in range(2):
        post.tap(post.button(1, "Reveal next toss"))
    check("0.00729" in post.figure(1).text_content(), "incorrect five-toss likelihood")

    factors = page.get_by_role("region", name="From tosses to powers")
    for action in ["Write the factors", "Group like terms", "Simplify"]:
        post.tap(factors.get_by_role("button", name=action))
    check("exponents" in factors.inner_text(), "no explanation for the powers")

    # Measure glyphs, since checking the circles alone missed the padding shift.
    def positions():
        return post.figure(2).evaluate("""figure => {
            const origin = figure.getBoundingClientRect();
            return [...figure.querySelectorAll('.mle-coin')].flatMap(coin => {
                const range = document.createRange();
                range.selectNodeContents(coin);
                const letter = range.getBoundingClientRect();
                return [letter.left-origin.left, letter.top-origin.top];
            });
        }""")

    check("0.03125 for the 50 percent" in post.label(2) and "0.00729 for the 90 percent" in post.label(2),
          "the bar chart must announce both coins' likelihoods before reveal")
    before = positions()
    post.tap(post.button(2, "Reveal the curve"))
    after = positions()
    check(len(before) == len(after) == 10 and all(abs(a-b) < .1 for a, b in zip(before, after)),
          "the letters on the coins moved on reveal")
    post.tap(post.button(2, "All heads"))
    check("highest at 1.00" in post.label(2), "all heads should peak at one")
    post.button(2, "Toss 1,", exact=False).press("Enter")
    check("highest at 0.80" in post.label(2), "a keyboard flip did not change the peak")

    post.tap(post.button(3, "Find the peak"))
    post.button(3, "Try the right side").wait_for()
    check("slope 0.0000" in post.label(3), "tangent should be horizontal")
    post.slider(3, "Probability of heads").press("ArrowRight")
    check("slope -" in post.label(3), "slope should turn negative after the peak")

    def check_curves():
        check(post.label(4).startswith("Likelihood at 0.50 is 0.03125"), "wrong upper curve")
        check(post.label(4, 1).startswith("Log-likelihood at 0.50 is -3.466"), "wrong lower curve")

    check_curves()
    post.slider(4, "Probability of heads").press("Home")
    check(post.label(4).startswith("Likelihood at 0.01 is less than 0.00001"),
          "a positive likelihood was announced as zero")
    check(post.label(4, 1).startswith("Log-likelihood at 0.01 is -13.836"),
          "expected finite log-likelihood at the slider minimum")
    check(any("L(0.01)<0.00001" in "".join(text.split())
              for text in post.figure(4).locator(".katex-html").all_text_contents()),
          "visible likelihood rounded a positive value to zero")
    post.tap(post.button(4, "Go to peak"))
    check("0.03456" in post.label(4) and "-3.365" in post.label(4, 1), "peaks do not line up")
    post.tap(post.button(4, "Reset both curves"))
    check_curves()
    post.press(4, .35, .5, 1)
    check(post.label(4).split()[2] == post.label(4, 1).split()[2] != "0.50",
          "lower plot did not move both cursors")
    post.scroll_past(4, lambda: post.label(4), "the shared guess")

    post.tap(post.button(5, "100"))
    check("0.1335" in post.label(5), "incorrect relative likelihood at 100 tosses")
    guess = post.slider(5, "Guess for probability of heads")
    guess.press("Home")
    check(post.label(5).endswith("gives 0.0000"), "zero is possible at the boundary")
    guess.press("ArrowRight")
    check(post.label(5).endswith("less than 0.0001"), "a positive likelihood rounded to zero")
    check("already below" in post.figure(5).inner_text(), "missing small likelihood comparison")
    game = page.get_by_role("region", name="One more coin")
    post.tap(game.get_by_role("button", name="70%"))
    check("Exactly" in game.inner_text(), "wrong feedback for seven heads")
    return post.end()


def anova(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "one-factor-anova-r")
    page, check = post.page, post.check
    post.start({1: 6, 2: 10, 4: 10, 5: 6})
    check(page.locator(".prose > ol").evaluate_all("lists => lists.map(el => el.start)") == list(range(1, 7)),
          "R instructions should run from step 1 through step 6")
    post.tap(post.button(1, "Control"))
    check("17.80" in post.caption(1), "group prediction didn't reveal the tallest mean")
    post.tap(post.button(2, "Try 50% more spread"))
    post.tap(post.button(2, "See these numbers in the table"))
    check(page.evaluate("document.activeElement.id") == "figure-4", "table link went to the stack")
    check("0.05956" in post.figure(4).text_content(), "changed spread not in the table")
    post.tap(post.button(3, "Apply stack()"))
    check("row 14" in post.caption(3), "fourth deficient tree lost its stacked row")
    post.tap(post.button(3, "Rename columns"))
    post.slider(3, "Tree number").press("End")
    check("14.4" in post.caption(3) and "Slow_release" in post.caption(3), "wrong final tree")
    post.tap(post.button(4, "Use R data"))
    post.tap(post.button(4, "F ratio"))
    post.tap(post.figure(4).locator("summary"))
    post.tap(post.button(4, "Read the p-value"))
    check("0.00342" in post.figure(5).text_content(), "wrong original tail")

    # The first change used to insert a banner and lengthen a caption above
    # this slider. Make the check independent of browser scroll anchoring.
    spread = "Within-group spread"
    slider = post.slider(5, spread)
    page.evaluate("document.documentElement.style.overflowAnchor = 'none'")
    slider.evaluate("el => el.scrollIntoView({block:'center'})")
    settle(page)
    box = slider.bounding_box()
    x, y = box["x"] + box["width"] * .4, box["y"] + box["height"] / 2
    if post.touch and name == "chrome":
        hand = Hand(page)
        hand.down(0, x, y)
        hand.move({0: (box["width"] * .47, 0)})
        hand.up(0)
    else:
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + box["width"] * .47, y, steps=6)
        page.mouse.up()
    changed = post.value(5, spread)
    check(changed > 1.3 and changed == post.value(2, spread), "spread controls out of sync")
    check(abs(slider.bounding_box()["y"] - box["y"]) <= post.slack, "F test moved during drag")
    page.evaluate("document.documentElement.style.removeProperty('overflow-anchor')")
    slider.press("Home")
    post.tap(post.button(5, "Zoom into tail"))
    check("less than" in post.caption(5), "small tail reported as zero")
    post.tap(post.figure(5).locator("summary"))
    return post.end()


# Follows a figure frame by frame while something in it is pressed. The prose
# has to be the same elements after, as replacing them is what moves the page.
WATCH = """(selector) => {
  const figure = document.querySelector(selector);
  const { top } = figure.getBoundingClientRect(), from = scrollY;
  window.words = [...document.querySelectorAll('.prose > p, .prose > p .katex')];
  window.moved = 0;
  const look = () => {
    window.moved = Math.max(window.moved, Math.abs(figure.getBoundingClientRect().top - top), Math.abs(scrollY - from));
    window.watching = requestAnimationFrame(look);
  };
  look();
}"""
WATCHED = """() => {
  cancelAnimationFrame(window.watching);
  return [window.moved, window.words.filter((el) => !el.isConnected).length];
}"""


def optimization(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "unconstrained-opt")
    page, check = post.page, post.check
    calm = MODES[mode][5] == "reduce"

    def view(n):
        """The angle and tilt a surface is drawn from now."""
        settle(page)
        return tuple(float(v) for v in post.figure(n).locator("[data-view]").get_attribute("data-view").split())

    def turns(n):
        """Whether a surface is turning by itself."""
        drawing(page, n)
        before = view(n)
        try:
            page.wait_for_function(
                "([n, before]) => document.querySelector(`#figure-${n} [data-view]`).dataset.view !== before",
                arg=[n, " ".join(f"{v:.1f}" for v in before)],
                timeout=1200,
            )
        except TimeoutError:
            return False
        return True

    def start(n):
        """Set a surface turning, however the page left it."""
        if post.button(n, "Resume rotation").count():
            post.tap(post.button(n, "Resume rotation"))

    # Figure 3: a choice holds the surface where it is.
    page.emulate_media(reduced_motion="no-preference")
    start(3)
    check(turns(3), "the first surface isn't turning")
    post.tap(post.button(3, "Bowl"))
    held = view(3)
    check("Strict minimum" in post.label(3), f"the bowl says {post.label(3)}")
    check(not turns(3), "it still turns after a choice")

    # Each surface turns, pauses, tilts and resets alone.
    start(4)
    check(turns(4), "pausing Figure 3 stopped Figure 4")
    check(view(3) == held, "Figure 4 turned Figure 3")
    post.tap(post.button(4, "Pause rotation"))
    check(not turns(4), "Figure 4 didn't pause")
    handle = post.slider(4, "Rotate surface")
    handle.press("Home")
    check(view(4) == (32, 29), f"Home went to {view(4)}")
    handle.press("ArrowRight")
    handle.press("ArrowDown")
    check(view(4) == (27, 34), f"the arrow keys went to {view(4)}")
    check(view(3) == held, "the keys on Figure 4 turned Figure 3")
    box = drawing(page, 3)
    if not post.touch:
        page.mouse.move(*at(box, box["vw"] * 0.4, box["vh"] * 0.4))
        page.mouse.down()
        page.mouse.move(*at(box, box["vw"] * 0.5, box["vh"] * 0.6), steps=5)
        page.mouse.up()
    elif name == "chrome":
        hand = Hand(page)
        hand.down(0, *at(box, box["vw"] * 0.4, box["vh"] * 0.5))
        hand.move({0: (box["w"] / 10, 0)})
        hand.up(0)
    if not post.touch or name == "chrome":
        turned = (held[0] - view(3)[0]) % 360
        check(abs(turned - 30) <= 2, f"a tenth of the width turned it {turned} degrees")
    check(view(4) == (27, 34), "dragging Figure 3 turned Figure 4")
    post.scroll_past(3, lambda: view(3), "the first surface")
    post.scroll_past(4, lambda: view(4), "the second surface")
    kept = view(3)
    post.tap(post.button(3, "Saddle"))
    check(view(3) == kept, "a new surface changed the view")
    check("Saddle point" in post.label(3) and "maximum" in post.caption(3), "the saddle isn't explained")
    post.tap(post.button(3, "Resume rotation"))
    check(turns(3) and not turns(4), "Resume in Figure 3 started Figure 4")
    if post.touch and name == "chrome":
        box = drawing(page, 3)
        swipe(page, *at(box, box["vw"] * 0.6, box["vh"] * 0.75), -80)
        check(post.button(3, "Pause rotation").count() == 1, "scrolling past the surface stopped it")
    post.tap(post.button(3, "Reset surface"))
    check(view(3) == (32, 29) and not turns(3), f"Reset left the surface at {view(3)}")
    check("Strict maximum" in post.label(3), "Reset didn't bring back the hill")
    check(view(4) == (27, 34), "resetting Figure 3 reset Figure 4")

    post.start({1: 13, 2: 11, 5: 15})
    wide = page.locator(".prose > .katex-display").evaluate_all(
        "els => els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.querySelector('.katex-html').textContent.slice(0, 30))"
    )
    check(not wide, f"equations wider than the article {wide}")

    # Figure 1: press the bottom of the deeper valley, then level the two.
    across = lambda x: lambda w: (31 + (w - 50) * (x + 1.55) / 3.1) / w
    width = drawing(page, 1)["vw"]
    post.press(1, across(-1)(width), 0.5)
    got = post.value(1, "Position")
    check(abs(got + 1) <= 0.02 * post.slack, f"pressed x = -1, got {got}")
    post.scroll_past(1, lambda: post.value(1, "Position"), "the point")
    post.tap(post.button(1, "Left valley"))
    check("global minimum" in post.caption(1) and "0.0000" in post.label(1), f"left valley: {post.label(1)}")
    post.tap(post.button(1, "Equal depths"))
    post.tap(post.button(1, "Right valley"))
    check("two minimizers" in post.caption(1) and "0.0000" in post.label(1), f"equal valleys: {post.label(1)}")
    post.slider(1, "Position").press("ArrowLeft")
    check(post.value(1, "Position") == 0.99, "arrow key on the position")

    # Figure 2: press straight left of p, turn past it, then find a level start.
    post.press(2, 0.2, 0.5)
    got = post.value(2, "Direction in degrees")
    check(abs(got - 180) <= post.slack, f"pressed left of p, got {got} degrees")
    if not post.touch:
        # Straight up, which only counts as a drag where any direction does.
        box = drawing(page, 2)
        page.mouse.move(*at(box, box["vw"] * 0.8, box["vh"] * 0.5))
        page.mouse.down()
        page.mouse.move(*at(box, box["vw"] * 0.8, box["vh"] * 0.1), steps=5)
        got = post.value(2, "Direction in degrees")
        page.mouse.up()
        want = math.degrees(math.atan2(0.4 * box["vh"], 0.23 * box["vw"]))
        check(abs(got - want) <= 1.5 * post.slack, f"dragged to {want:.0f} degrees, got {got}")
    post.scroll_past(2, lambda: post.value(2, "Direction in degrees"), "the arrow")
    post.tap(post.button(2, "Steepest descent"))
    check("slope of -2.00" in post.label(2, 1) and "steepest descent" in post.caption(2), "steepest descent")
    post.slider(2, "Direction in degrees").press("ArrowRight")
    check("even faster" in post.caption(2), "a degree past the steepest should ask for a faster way")
    post.tap(post.button(2, "Zero slope"))
    check("tangent to a level curve" in post.caption(2) and "slope of 0.00" in post.label(2, 1), "zero slope")

    # Figure 4: the eigenvalues, then what a zero one hides.
    for value_, words in (("0", "Line of maxima"), ("-3", "Strict maximum")):
        post.slider(4, "First eigenvalue").fill(value_)
        check(words in post.label(4), f"eigenvalue {value_} says {post.label(4)}")
    post.slider(4, "First eigenvalue").fill("0")
    post.slider(4, "Second eigenvalue").fill("0")
    check("Flat plane" in post.label(4) and "both eigenvalues are zero" in post.caption(4), "two zeros")
    post.tap(post.button(4, "One zero eigenvalue"))
    for action, words in (
        ("Add y to the fourth", "Strict minimum"),
        ("No fourth power", "Line of minima"),
        ("Subtract y to the fourth", "Saddle point"),
    ):
        post.tap(post.button(4, action))
        check(words in post.label(4) and "2 along x and 0 along y" in post.label(4), f"{action} says {post.label(4)}")
    check(view(4) == (27, 34), "the eigenvalues turned the surface")

    # Figure 5: leave the start, follow the valley, and stop at the minimum.
    check("24.2000" in post.label(5), f"Rosenbrock's start says {post.label(5)}")
    if not post.touch:
        box = drawing(page, 5)
        x = lambda v: 38 + (box["vw"] - 55) * (v + 1.6) / 3.2
        y = lambda v: box["vh"] - 29 - (box["vh"] - 41) * (v + 0.5) / 3
        page.mouse.move(*at(box, x(-1.2), y(1)))
        page.mouse.down()
        page.mouse.move(*at(box, x(-1.2), y(2)), steps=5)
        got = post.value(5, "Position x"), post.value(5, "Position y")
        page.mouse.up()
        check(
            abs(got[0] + 1.2) <= 0.02 * post.slack and abs(got[1] - 2) <= 0.03 * post.slack,
            f"dragged straight up to {got}",
        )
    else:
        post.press(5, 0.5, 0.5)
        check(post.value(5, "Position x") != -1.2, "a tap didn't move the point")
    post.scroll_past(5, lambda: post.label(5), "the point")
    post.tap(post.button(5, "Follow the valley"))
    post.slider(5, "Position x").fill("0.5")
    check("y = 0.2500 the value is 0.2500" in post.label(5), f"in the valley: {post.label(5)}")
    post.slider(5, "Position x").press("ArrowRight")
    post.tap(post.button(5, "Move freely"))
    check(post.value(5, "Position y") == 0.26, "it left the valley somewhere else")
    post.tap(post.button(5, "Show minimum"))
    check("0.0000" in post.label(5) and "global minimum" in post.caption(5), "the minimum")
    for summary in page.locator("figure[id] summary").all():
        summary.click()
    settle(page)
    wide = page.locator("figure[id] details .katex-display").evaluate_all(
        "els => els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.querySelector('.katex-html').textContent.slice(0, 30))"
    )
    check(not wide, f"workings run off the edge: {wide}")
    post.end()

    # A fresh page, with nothing pressed yet. The surfaces turn unless the reader
    # asked for no motion, and the first choice must not move the page or replace
    # the words around it. A reload drops the width and zoom that open_page set,
    # so carry them over.
    scale = page.evaluate("document.getElementById('root').style.cssText")
    check(("zoom" in scale) == post.zoomed, f"the page was scaled by {scale!r}")
    page.emulate_media(reduced_motion=MODES[mode][5])
    page.reload()
    page.wait_for_selector("#figure-4 svg[role=img]", timeout=60000)
    page.evaluate("(scale) => { document.getElementById('root').style.cssText = scale }", scale)
    steady(page)
    check((turns(3), turns(4)) == (not calm, not calm), "the surfaces opened in the wrong state")
    post.figure(3).evaluate("el => scrollBy(0, el.getBoundingClientRect().top - 90)")
    page.wait_for_timeout(100)
    before = view(3)
    page.evaluate(WATCH, "#figure-3")
    post.tap(post.button(3, "Bowl"))
    page.wait_for_timeout(200)
    moved, replaced = page.evaluate(WATCHED)
    check(moved <= 0.5, f"the first press on Bowl moved the page by {moved}px")
    check(replaced == 0, f"the first press on Bowl replaced {replaced} pieces of the article")
    held = view(3)
    check(abs((held[0] - before[0] + 180) % 360 - 180) < 25 and held[1] == before[1], f"Bowl turned it from {before} to {held}")
    return check


def convex(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "convex-linear-opt-cvxpy")
    check = post.check
    post.start({1: 9, 2: 9, 3: 8, 5: 9, 6: 9, 7: 5, 8: 9})
    if mode in ("phone", "small-phone"):
        # Seven at 390px. post.end() reaches both ends of each from the keyboard.
        wide = [tag for _, tag in post.page.evaluate(WIDE, BLOCKS) if tag == "pre"]
        check(len(wide) >= 7, f"only {len(wide)} of the wide code blocks were found")

    for route in ["Direct", "Through C"]:
        post.tap(post.button(1, f"Send one unit · {route}"))
    check("Everything arrived for 102" in post.caption(1), "the two deliveries did not cost 102")
    post.tap(post.button(2, "Add equality"))
    check("segment" in post.label(2), "the equality did not leave a segment")
    post.tap(post.button(3, "Show minimum"))
    check("(1, 1)" in post.label(3), "wrong minimizer")
    post.slider(3, "Objective").press("ArrowLeft")
    check("misses" in post.label(3), "a point below the minimum was feasible")

    post.jumps(4, post.button(4, "Go downhill"), "the descent")
    check("right valley" in post.caption(4), "wrong local minimum")
    post.tap(post.button(4, "Other side"))
    check("Both found" in post.caption(4), "wrong minimum on the left")
    post.tap(post.button(4, "Feasible sets"))
    post.slider(4, "Distance along segment").press("Home")
    check("Move the point" in post.caption(4), "the endpoint was outside the set")

    totals = post.figure(5).locator("tbody tr:last-child td:nth-last-child(-n+2)")
    check(totals.evaluate_all("""cells => cells.length === 2 && cells.every(cell =>
        cell.scrollWidth <= cell.clientWidth + 1)"""), "the two negative balances at F need separate columns")
    post.tap(post.button(5, "Select road BC"))
    post.tap(post.button(5, "Select location C"))
    post.slider(5, "Units on BC").press("End")
    check(post.figure(5).locator("[data-bad=true]").count() == 2, "a road changes two rows")
    post.tap(post.button(6, "Fill the cheaper route"))
    check("BC: 6" in post.label(6), "the cheaper road did not fill")
    post.slider(7, "Via detour").press("End")
    check("still 98" in post.caption(7), "changing the split broke the tie")
    post.tap(post.button(7, "10"))
    check("found the minimum" in post.caption(7), "the cheaper detour should win")
    post.tap(post.button(8, "Buy another unit"))
    check("BC: 7" in post.label(8) and "BF: 0" in post.label(8), "upgrade did not reroute the shipment")
    post.tap(post.button(8, "Compare costs"))
    guide = post.figure(8).locator("[data-capacity-guide]")
    start = guide.evaluate("path => path.getBBox().x")
    post.slider(8, "Capacity of BC").press("ArrowRight")
    check(guide.evaluate("""(path, start) => {
        const {x, width, height} = path.getBBox()
        return x > start && width === 0 && height > 0
    }""", start), "the vertical cost guide should move with the capacity")
    check("unused" in post.caption(8) or "back where" in post.caption(8), "unexpected second upgrade")
    box = drawing(post.page, 8)
    mouse = post.page.mouse
    mouse.move(box["x"] + box["w"] / 2, box["y"] + box["h"] / 2)
    mouse.down()
    for edge, limit, phrase in [(0, 6, "Would you pay"), (1, 9, "went unused")]:
        x = box["x"] + edge * box["w"] + (10 if edge else -10)
        mouse.move(x, box["y"] + box["h"] / 2, steps=4)
        check(post.value(8, "Capacity of BC") == limit and phrase in post.caption(8),
              f"dragging past the edge should stop at capacity {limit}")
    mouse.up()
    check("Everything arrived for 102" in post.caption(1), "changing capacity changed the first delivery")
    return post.end()
