"""Check blog line art or assemble a portable light/dark proof sheet."""

import argparse
import json
import re
import xml.etree.ElementTree as ET
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
SVG = "{http://www.w3.org/2000/svg}"
VIEWBOX = "0 0 88 72"
PEN = {
    "id": "art", "fill": "none", "stroke": "currentColor", "stroke-width": "1.75",
    "stroke-linecap": "round", "stroke-linejoin": "round",
}
SHAPES = {
    "g": "", "path": "d", "circle": "cx cy r", "ellipse": "cx cy rx ry",
    "line": "x1 y1 x2 y2", "rect": "x y width height rx ry",
    "polygon": "points", "polyline": "points",
}
NUMBER = r"[-+]?(?:\d*\.)?\d+"
PAINT = r"none|currentColor|var\(--background, white\)"
STYLE = {
    "stroke": PAINT, "fill": PAINT, "fill-rule": "evenodd|nonzero",
    "opacity": NUMBER, "fill-opacity": NUMBER, "stroke-opacity": NUMBER,
    "stroke-width": NUMBER, "stroke-dasharray": r"[\d., ]+", "stroke-dashoffset": NUMBER,
    "transform": r"(?:(?:translate|scale|rotate)\([-+\d., ]+\)\s*)+",
}
DATA = {"d": r"[Mm][-+\d.,\sMmLlHhVvCcSsQqTtAaZz]+", "points": r"[-+\d.,\s]+"}


def drawing(file):
    """Allow only the small, static SVG vocabulary used by the site."""
    text = file.read_text(encoding="utf-8")
    if "<!DOCTYPE" in text or "<?" in text:
        raise ValueError(f"{file}: omit declarations and processing instructions")
    try:
        svg = ET.fromstring(text)
    except ET.ParseError as error:
        raise ValueError(f"{file}: {error}") from error
    if svg.tag != SVG + "svg" or svg.attrib != {"viewBox": VIEWBOX}:
        raise ValueError(f"{file}: expected the SVG namespace and viewBox {VIEWBOX}")
    if len(svg) != 1 or svg[0].tag != SVG + "g" or svg[0].attrib != PEN:
        raise ValueError(f"{file}: use the standard #art group and pen settings")

    group = svg[0]
    painted = False
    for element in svg.iter():
        if (element.text or "").strip() or (element.tail or "").strip():
            raise ValueError(f"{file}: drawings cannot contain text")
        element.text = element.tail = None
        if element is svg:
            continue
        tag = element.tag.removeprefix(SVG)
        if element.tag != SVG + tag or tag not in SHAPES:
            raise ValueError(f"{file}: unsupported element {tag}")
        element.tag = tag  # Inline in HTML, inheriting the parent SVG namespace.
        if element is group:
            continue
        for key, value in element.items():
            pattern = STYLE.get(key)
            if key in SHAPES[tag].split():
                pattern = DATA.get(key, NUMBER)
            if not pattern or not re.fullmatch(pattern, value):
                raise ValueError(f"{file}: invalid {tag} attribute {key}={value!r}")
        if tag != "g":
            if len(element) or not any(key in element.attrib for key in SHAPES[tag].split()):
                raise ValueError(f"{file}: expected a simple {tag} with geometry")
            painted = True
    if not painted:
        raise ValueError(f"{file}: empty drawing")
    return group


def catalog(root):
    posts = {p.stem for p in (root / "src/content/blog").glob("*.md")}
    featured = {}
    for entry in json.loads((root / "src/content/selected-writing.json").read_text()):
        slug = entry["slug"]
        if slug in featured:
            raise ValueError(f"Duplicate featured post: {slug}")
        for key in ("title", "summary"):
            if not isinstance(entry.get(key), str) or not entry[key].strip():
                raise ValueError(f"Missing {key} for {slug}")
        featured[slug] = entry["title"]

    art = {}
    seen = {}
    for file in sorted((root / "public/media/blog").glob("*/illustration.svg")):
        slug = file.parent.name
        if slug not in posts:
            raise ValueError(f"{file}: no matching blog post")
        art[slug] = drawing(file)
        signature = ET.canonicalize(ET.tostring(art[slug], encoding="unicode"))
        if signature in seen:
            raise ValueError(f"{file}: duplicate drawing of {seen[signature]}")
        seen[signature] = slug
    missing = featured.keys() - art.keys()
    if missing:
        raise ValueError(f"Missing featured illustrations: {', '.join(sorted(missing))}")
    return featured, art


def palette(root):
    """Read the site's paired light/dark tokens in CSS source order."""
    css = (root / "src/index.css").read_text()
    inks = {}
    for name, color in re.findall(r"--(illustration-\d+|primary|background):\s*(#[\da-fA-F]{6});", css):
        inks.setdefault(name, []).append(color)
    if not {"background", "primary"} <= inks.keys() or any(len(pair) != 2 for pair in inks.values()):
        raise ValueError("Expected light and dark illustration tokens in src/index.css")
    return inks


REFERENCES = ("prompting-an-agent", "ppo", "slice-surface-genus", "gradient-descent", "random-forests")

HEADER = """<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Writing illustrations</title>
<style>
*{box-sizing:border-box}
body{margin:auto;max-width:66rem;color:#15181f;background:#f7f6f2;font:15px/1.4 system-ui,sans-serif}
h1,h2{font:italic 2rem/1.12 Georgia,serif;letter-spacing:-.025em;margin:0}
header{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:.5rem;padding:1rem}
small{font:13px/1.4 system-ui,sans-serif;color:#5d6371}
section{display:grid;grid-template-columns:minmax(0,1.5fr) 1fr 1fr;border-top:1px solid #15181f24}
h2{font-size:1.32rem;padding:1rem;align-self:center;overflow-wrap:anywhere;text-wrap:pretty}
h2 small{display:block;margin-bottom:4px}
div{display:flex;justify-content:space-evenly;align-items:center;padding:12px 0;color:var(--light)}
div+div{--background:#0d0f14;background:var(--background);color:var(--dark)}
svg{display:block;max-width:59%;height:auto}
svg+svg{max-width:38%}
@media(max-width:680px){section{grid-template-columns:1fr 1fr}h2{grid-column:1/-1}div{border-top:1px solid #15181f14}}
</style>
<header><h1>Writing illustrations</h1><small>Light and dark · 88 and 56 px</small></header>
"""


def sheet(root, featured, art, files, slug):
    layout = json.loads((root / "public/latent/layout.json").read_text())
    docs = {d["id"].split("/", 1)[1]: d for d in layout["docs"] if d["kind"] == "blog"}
    rows = []
    for file in files:
        post = slug or (file.parent.name if file.parent.name in docs else file.stem)
        rows.append((post, file.stem.replace("-", " "), drawing(file)))
    order = REFERENCES if files else [*featured, *(s for s in art if s not in featured)]
    rows.extend((post, None, art[post]) for post in order)

    inks = palette(root)
    paper, night = inks["background"]
    parts = [HEADER.replace("#f7f6f2", paper).replace("#0d0f14", night)]
    for index, (post, option, group) in enumerate(rows):
        doc = docs.get(post, {})
        topic = layout["topics"][doc["topic"]] if doc else {}
        ink = f"illustration-{doc['topic'] + 1}" if doc else "primary"
        light, dark = inks.get(ink, inks["primary"])
        title = featured.get(post) or doc.get("title", post)
        label = f"Option {index + 1} · {option}" if option else topic.get("label", "Writing")
        group.set("id", f"art-{index}")
        pictures = "".join(
            f'<svg width="{width}" viewBox="{VIEWBOX}"><use href="#art-{index}"/></svg>'
            for width in (88, 56)
        )
        parts.append(
            f'<section style="--light:{light};--dark:{dark};--background:{paper}">'
            f'<h2><small>{escape(label)}</small>{escape(title)}</h2>'
            f'<svg width="0" height="0" style="position:absolute"><defs>'
            f'{ET.tostring(group, encoding="unicode")}</defs></svg>'
            f'<div aria-hidden="true">{pictures}</div><div aria-hidden="true">{pictures}</div></section>'
        )
    return "\n".join(parts) + "\n</html>\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(required=True, dest="command")
    commands.add_parser("check", help="validate the illustration library")
    proof = commands.add_parser("sheet", help="preview the library or candidates with references")
    proof.add_argument("--out", type=Path, required=True)
    proof.add_argument("--slug", help="blog slug for candidate titles and ink")
    proof.add_argument("files", nargs="*", type=Path)
    args = parser.parse_args()
    try:
        featured, art = catalog(ROOT)
        if args.command == "sheet":
            html = sheet(ROOT, featured, art, args.files, args.slug)
            args.out.write_text(html, encoding="utf-8")
            print(args.out)
        else:
            print(f"Checked {len(art)} illustrations, including all {len(featured)} featured posts.")
    except (OSError, ValueError, KeyError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
