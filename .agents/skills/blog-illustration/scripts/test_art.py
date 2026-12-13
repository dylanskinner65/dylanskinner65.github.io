import json
import tempfile
import unittest
from pathlib import Path

import art

SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 72">
  <g id="art" fill="none" stroke="currentColor" stroke-width="1.75"
     stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 12H76" stroke-dasharray="2 4"/>
    <circle cx="24" cy="12" r="4" fill="var(--background, white)"/>
  </g>
</svg>"""


class IllustrationTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        posts = self.root / "src/content/blog"
        posts.mkdir(parents=True)
        for slug in ("ppo", "other"):
            (posts / f"{slug}.md").touch()
        self.selection = posts.parent / "selected-writing.json"
        self.selection.write_text('[{"slug":"ppo","title":"A & B","summary":"Why?"}]')
        self.file = self.root / "public/media/blog/ppo/illustration.svg"
        self.file.parent.mkdir(parents=True)
        self.file.write_text(SVG)

    def test_only_featured_posts_require_art(self):
        featured, drawings = art.catalog(self.root)
        self.assertEqual(list(featured), ["ppo"])
        self.assertEqual(list(drawings), ["ppo"])
        self.file.unlink()
        with self.assertRaisesRegex(ValueError, "Missing featured illustrations: ppo"):
            art.catalog(self.root)

    def test_empty_teaser(self):
        self.selection.write_text('[{"slug":"ppo","title":"PPO","summary":"  "}]')
        with self.assertRaisesRegex(ValueError, "Missing summary for ppo"):
            art.catalog(self.root)

    def test_duplicates_and_unknown_slugs(self):
        extra = self.file.parents[1] / "other/illustration.svg"
        extra.parent.mkdir()
        extra.write_text(SVG.replace("  ", " "))
        with self.assertRaisesRegex(ValueError, "duplicate drawing"):
            art.catalog(self.root)
        extra.parent.rename(extra.parent.with_name("typo"))
        with self.assertRaisesRegex(ValueError, "no matching blog post"):
            art.catalog(self.root)
        self.selection.write_text(json.dumps([{"slug": "ppo", "title": "A", "summary": "Why?"}] * 2))
        with self.assertRaisesRegex(ValueError, "Duplicate featured post"):
            art.catalog(self.root)

    def test_reject_broken_markup_external_content_and_wrong_pen(self):
        for source in (
            SVG[:-3], SVG.replace("88 72", "88 77"), SVG.replace("1.75", "2"),
            SVG.replace("currentColor", "green"), SVG.replace("art", "wrong"),
            SVG.replace("<path", '<path style="stroke:red"'),
            SVG.replace("<path", '<path onload="alert(1)"'),
            SVG.replace("var(--background, white)", "url(https://example.com)"),
            SVG.replace("</g>", '<image href="other.svg"/></g>'),
            SVG.replace("</g>", "<script/> </g>"),
            '<?xml-stylesheet href="other.css"?>' + SVG,
            "<!DOCTYPE svg>" + SVG,
        ):
            with self.subTest(source=source), self.assertRaises(ValueError):
                self.file.write_text(source)
                art.drawing(self.file)

    def test_candidate_proofs_use_the_post_ink_and_five_references(self):
        layout = self.root / "public/latent/layout.json"
        layout.parent.mkdir()
        layout.write_text(json.dumps({
            "topics": [{"label": "RL"}],
            "docs": [{"kind": "blog", "id": "blog/ppo", "topic": 0}],
        }))
        (self.root / "src/index.css").write_text(
            ":root{--primary:#354eb4;--background:#ffffff;--illustration-1:#a4510d;}"
            ".dark{--primary:#8da9ff;--background:#000000;--illustration-1:#ffad63;}"
        )
        drawings = {slug: art.drawing(self.file) for slug in art.REFERENCES}
        candidate = self.root / "clip & bend.svg"
        candidate.write_text(SVG)
        html = art.sheet(self.root, {}, drawings, [candidate], "ppo")
        self.assertIn("Option 1 · clip &amp; bend", html)
        self.assertEqual(html.count("<section "), 6)
        for width in (56, 88):
            self.assertEqual(html.count(f'<svg width="{width}"'), 12)
        self.assertEqual(html.count('href="#art-0"'), 4)
        self.assertIn("--light:#a4510d;--dark:#ffad63", html)
