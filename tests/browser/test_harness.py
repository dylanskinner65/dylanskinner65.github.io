"""Checks that the checks fail when they should, on a small made-up page.

    uv run --no-project --with-requirements tests/browser/figures.py python tests/browser/test_harness.py

BROWSER picks chrome (the default) or webkit. With SHOTS, the pictures are kept.
"""

import os
import subprocess
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import articles
import dashboard_charts
import figures

BROWSER = os.environ.get("BROWSER", "chrome")
# One figure with a small button. Its drawing has no label, which stops spiral().
PAGE = b"""<!doctype html><html><body><div id="root"><div class="prose">
<figure id="figure-1"><svg role="img" viewBox="0 0 10 10" width="10" height="10"></svg>
<button style="height: 20px">Small</button></figure></div></div></body></html>"""


class Page(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write(PAGE)

    def log_message(self, *_):
        pass


def opens(path, then=lambda page, check: None):
    """A check that opens a path and then does something."""

    def check_page(browser, name, base, mode, shots):
        check = figures.Checks(f"{name} {mode} made-up", shots)
        page = figures.open_page(browser, base + path, mode, check, "#figure-1")
        then(page, check)
        return check

    return check_page


class Harness(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("localhost", 0), Page)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.base = f"http://localhost:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        kept = os.environ.get("SHOTS")
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.shots = Path(kept or folder.name) / self._testMethodName
        self.shots.mkdir(parents=True, exist_ok=True)

    def run_check(self, page, path="/blog/one"):
        _, passed, failed = figures.run((BROWSER, "desktop", page, self.base, str(self.shots), path))
        return passed, failed

    def pictures(self):
        found = sorted(self.shots.glob("FAILED-*.png"))
        self.assertTrue(all(file.stat().st_size > 1000 for file in found))
        return len(found)

    def test_the_right_page_passes(self):
        passed, failed = self.run_check(opens("/blog/one"))
        self.assertEqual((passed, failed, self.pictures()), (1, [], 0))

    def test_another_post_fails(self):
        _, failed = self.run_check(opens("/blog/two"))
        self.assertEqual(len(failed), 1)
        self.assertIn("opened /blog/two, not /blog/one", failed[0])
        self.assertEqual(self.pictures(), 1)

    def test_an_error_on_the_page_alone_leaves_a_picture(self):
        throw = lambda page, check: page.evaluate("setTimeout(() => { throw new Error('late') })")
        _, failed = self.run_check(opens("/blog/one", throw))
        self.assertEqual(len(failed), 1)
        self.assertIn("late", failed[0])
        self.assertEqual(self.pictures(), 1)

    def test_an_error_after_the_last_check_leaves_a_picture(self):
        check = figures.Checks("made-up", str(self.shots))
        with figures.sync_playwright() as p:
            browser = figures.launch(p, BROWSER)
            page = figures.open_page(browser, self.base, "desktop", check, "#figure-1")
            page.evaluate("setTimeout(() => { throw new Error('last') })")
            check.finish()
            browser.close()
        self.assertEqual(len(check.failed), 1)
        self.assertEqual(self.pictures(), 1)

    def test_the_dashboard_hears_errors_in_timers_and_frames(self):
        with figures.sync_playwright() as p:
            browser = figures.launch(p, BROWSER)
            view = dashboard_charts.View(browser, BROWSER, self.base, "desktop", str(self.shots), "made-up")
            page = view.open("/", lambda page: page.locator("#figure-1"))
            dates = "[Date.now(), +new Date(), new Date(0) instanceof Date, new Date(5).getTime(), typeof Date()]"
            now = page.evaluate(f"Date.parse('{dashboard_charts.fx.NOW}')")
            self.assertEqual(page.evaluate(dates), [now, now, True, 5, "string"])
            for start in ("setTimeout", "requestAnimationFrame"):
                page.evaluate(f"{start}(() => {{ throw new Error('in {start}') }})")
                page.wait_for_timeout(50)
            view.close()
            browser.close()
        self.assertEqual(len(view.check.failed), 2, view.check.failed)
        self.assertGreaterEqual(self.pictures(), 1)

    def test_a_crash_in_articles_keeps_what_failed_before_it(self):
        """As a command, since figures.py is then both the script and a module."""
        self.assertIs(articles.Checks, figures.Checks)
        command = [sys.executable, figures.__file__, "--url", self.base, "--browser", BROWSER]
        done = subprocess.run(
            [*command, "--page", "spiral", "--shots", str(self.shots)], capture_output=True, text=True, timeout=300
        )
        self.assertEqual(done.returncode, 1, done.stderr)
        for mode in figures.MODES:
            run = f"{BROWSER} {mode} prime-spiral: "
            self.assertIn(f"{run}figure 1 small targets", done.stdout)
            self.assertIn(f"{run}stopped at articles.py:", done.stdout)
        self.assertGreaterEqual(self.pictures(), len(figures.MODES))


if __name__ == "__main__":
    unittest.main(verbosity=2)
