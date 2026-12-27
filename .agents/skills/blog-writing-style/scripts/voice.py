"""Local editorial comparisons for Dylan's math posts. Python standard library only."""

import argparse
from collections import Counter
from pathlib import Path
import re
from statistics import median
import subprocess

ROOT = Path(__file__).resolve().parents[4]
# Published versions before the interactive rewrite series.
REVISION = "167e1baa3f3c5b68b0f4cb4be00ec0bdb36dd180"
CORPUS = (
    "aic-bic", "decision-trees", "feature-selection-l1-aic",
    "gradient-descent", "kernel-density-estimation", "linear-regression",
    "mle", "one-factor-anova-r", "random-forests",
)
WORDS = re.compile(r"[A-Za-z]+(?:'[A-Za-z]+)?")


def segments(markdown):
    """Keep prose around equations. A paragraph ending in a display is a break."""
    text = markdown.replace("’", "'").replace("\r\n", "\n")
    text = re.sub(r"\A---\n.*?\n---(?:\n|$)", "", text, flags=re.S)
    text = re.sub(r"(?ms)^ *(?P<fence>`{3,}|~{3,})[^\n]*\n.*?^ *(?P=fence) *$", "\n\n", text)
    text = re.sub(r"(?is)<(figure|pre|table|svg)\b[^>]*>.*?</\1>|<!--.*?-->", "\n\n", text)
    text = re.sub(r"\$\$.*?\$\$|!\[.*?\]\(.*?\)", "\n\n", text, flags=re.S)
    text = re.sub(r"(?m)^[ \t]*(?:[#|>]|:::|---).*", "", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"\$[^$\n]+?\$|`[^`\n]*`", " § ", text)
    text = re.sub(r"</?[A-Za-z][^>]*>", "", text)
    text = text.replace("p.m.f.", "PMF").replace("p.d.f.", "PDF")
    result = []
    for paragraph in re.split(r"\n\s*\n", text):
        prose = " ".join(paragraph.split())
        if len(WORDS.findall(prose)) >= 3:
            result.extend(s for s in re.split(r"(?<=[.?!])\s+", prose) if WORDS.search(s))
    return result


def changed(original, draft):
    """Discount moved or preserved sentences once each, including duplicates."""
    remaining = Counter(original)
    for sentence in draft:
        if remaining[sentence]:
            remaining[sentence] -= 1
        else:
            yield sentence


def stats(parts):
    words = WORDS.findall(" ".join(parts).lower())
    lengths = [len(WORDS.findall(s)) for s in parts]
    return (
        len(words), len(parts), median(lengths),
        sum(w in {"we", "us", "our"} for w in words) * 1000 / len(words),
        100 * sum(n <= 9 for n in lengths) / len(parts),
        sum(s.endswith("?") for s in parts),
    )


def original_text(slug):
    if not re.fullmatch("[a-z0-9-]+", slug):
        return None
    try:
        return subprocess.check_output(
            ["git", "show", f"{REVISION}:src/content/blog/{slug}.md"],
            cwd=ROOT, text=True, stderr=subprocess.DEVNULL,
        )
    except (FileNotFoundError, subprocess.CalledProcessError):
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("draft", type=Path)
    parser.add_argument("--original", type=Path, help="Earlier Markdown, overriding the archive")
    parser.add_argument("--peers", type=Path, nargs="+", help="Replace the math sample with comparable posts")
    parser.add_argument("--changes", action="store_true", help="Print new and revised prose with math omitted")
    args = parser.parse_args()
    text = args.draft.read_text(encoding="utf-8")
    match = re.search(r"""(?m)^slug:\s*["']?([a-z0-9-]+)""", text)
    slug = match[1] if match else args.draft.stem
    draft = segments(text)
    if not draft:
        parser.error("No body prose found in the draft.")
    before = args.original.read_text(encoding="utf-8") if args.original else original_text(slug)
    original = segments(before) if before else []
    if args.peers:
        peers = {str(p): segments(p.read_text(encoding="utf-8")) for p in args.peers
                 if p.resolve() != args.draft.resolve() and p.stem != slug}
    else:
        peers = {s: segments(original_text(s) or "") for s in CORPUS if s != slug}
    peers = {k: v for k, v in peers.items() if v}
    if not peers and not args.peers:
        print("Archive unavailable. Supply --peers and --original for a local comparison.")
    if peers:
        print("Peers", ", ".join(peers))
    print(f"{'Body prose':21}  Words  Parts  Median  We/1k  Short%  Questions")

    def row(name, metrics):
        w, count, middle, we, short, questions = metrics
        print(f"{name:21} {w:6g} {count:6g} {middle:7.2f} {we:6.1f} {short:7.1f} {questions:10g}")

    if original:
        row("Original", stats(original))
    if peers:
        row("Median across peers", [median(col) for col in zip(*(stats(p) for p in peers.values()))])
    row("Draft", stats(draft))
    additions = list(changed(original, draft))
    if original and additions:
        row("New or revised", stats(additions))
    if original:
        print(f"{len(draft) - len(additions)} of {len(original)} original prose segments retained after normalization.")
    else:
        print("No original for comparison. Supply --original to isolate edits.")
    if args.changes:
        for sentence in additions:
            print("-", sentence)


if __name__ == "__main__":
    main()
