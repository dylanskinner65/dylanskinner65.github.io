# /// script
# requires-python = ">=3.11,<3.13"
# dependencies = [
#   "numpy>=1.26",
#   "pyyaml>=6",
#   "fastembed>=0.4",
#   "model2vec>=0.4",
# ]
# ///
"""Build the data behind the latent-space map.

Run with `npm run embed` (which calls `uv run scripts/latent/build_latent.py`).

1. Split every blog post, project and talk into sections.
2. Embed each section with a strong model (bge-base) and lay the sections out
   in 3D with t-SNE, recording snapshots so the page can replay the run.
3. Embed the same sections with a small static model (Model2Vec "potion") and
   export that model's lookup table, so the browser can embed visitor queries
   itself with no server.
4. Check the static model against the strong one on a fixed set of queries and
   write the comparison to eval-report.md.

Outputs go to public/latent/ and are committed; the Vite build refuses to ship
if a content file changed since they were generated.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import struct
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import yaml

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "src" / "content"
OUT = ROOT / "public" / "latent"
HERE = Path(__file__).resolve().parent

STRONG_MODEL = "BAAI/bge-base-en-v1.5"
BGE_QUERY_PREFIX = "Represent this sentence for searching relevant passages: "
SEARCH_MODELS = {
    # name: (hf repo, dims kept)
    "potion-2M": ("minishlab/potion-base-2M", 64),
    "potion-8M-128": ("minishlab/potion-base-8M", 128),
    "potion-8M": ("minishlab/potion-base-8M", 256),
}
SECTION_TYPES = {"blog": "/blog/", "projects": "/projects/", "talks": "/talks/"}
FRONTMATTER = re.compile(r"^---\s*\n(.*?)\n---\s*\n?(.*)$", re.S)

LAYOUT_TITLE = False  # set from --layout-title
MAX_WORDS = 320
MIN_WORDS = 45
CODE_LINES_KEPT = 6


CACHE = HERE / ".cache"


def embed_strong(model, texts: list[str], label: str) -> np.ndarray:
    """Embed with the strong model, reusing vectors cached by text hash.

    bge-base on CPU is the slow step of the build, so unchanged sections are
    read from scripts/latent/.cache/ instead of being embedded again.
    """
    CACHE.mkdir(exist_ok=True)
    path = CACHE / f"{STRONG_MODEL.replace('/', '__')}.npz"
    cache = dict(np.load(path)) if path.exists() else {}
    keys = [hashlib.sha1(t.encode()).hexdigest() for t in texts]
    todo = sorted({k: t for k, t in zip(keys, texts) if k not in cache}.items())
    print(f"{label}: {len(texts) - len(todo)} cached, embedding {len(todo)}", flush=True)
    for i in range(0, len(todo), 32):
        part = todo[i : i + 32]
        for (k, _), v in zip(part, model.embed([t for _, t in part], batch_size=32)):
            cache[k] = np.asarray(v, dtype=np.float32)
        print(f"  {min(i + 32, len(todo))}/{len(todo)}", flush=True)
        np.savez(path, **cache)
    X = np.stack([cache[k] for k in keys]).astype(np.float32)
    return X / np.linalg.norm(X, axis=1, keepdims=True)


# ---------------------------------------------------------------- chunking --


@dataclass
class Section:
    doc: str  # "blog/gradient-descent"
    heading: str | None
    text: str
    parts: list[str] = field(default_factory=list)


def slugify(s: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return s[:48] or "section"


def clean_inline(line: str) -> str:
    line = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", line)  # images
    line = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", line)  # links -> text
    line = re.sub(r"<[^>]+>", " ", line)  # html tags
    # \indicator is site-only notation for \mathbb{I}. Embed the usual TeX, so
    # the choice of macro doesn't move the map or change search. A pair of
    # backslashes is a line break, not the start of a command.
    line = re.sub(r"(?<!\\)((?:\\\\)*)\\indicator(?![A-Za-z])", r"\1\\mathbb{I}", line)
    line = re.sub(r"[*_`]{1,3}", "", line)  # emphasis / inline code ticks
    return line


def split_sections(doc: str, body: str) -> list[Section]:
    """Cut a markdown body into sections at headings (levels 1-4).

    Code blocks are kept but shortened, so code-heavy sections still carry a
    hint of what they implement without drowning the prose.
    """
    sections: list[Section] = [Section(doc, None, "")]
    # photo credits ("Photo by … on Unsplash") are not part of what a post is about
    body = re.sub(r"<figcaption\b.*?</figcaption>", "", body, flags=re.S | re.I)
    lines = body.splitlines()
    in_code = False
    code_kept = 0
    buf: list[str] = []

    def flush():
        sections[-1].text = (sections[-1].text + "\n" + "\n".join(buf)).strip()
        buf.clear()

    for raw in lines:
        stripped = raw.strip()
        if stripped.startswith("```"):
            in_code = not in_code
            code_kept = 0
            continue
        if in_code:
            if code_kept < CODE_LINES_KEPT and stripped:
                buf.append(stripped)
                code_kept += 1
            continue
        if stripped.startswith(":::"):
            continue  # directive fences such as :::code-tabs
        m = re.match(r"^(#{1,6})\s+(.*)$", stripped)
        if m and len(m.group(1)) <= 4:
            flush()
            sections.append(Section(doc, clean_inline(m.group(2)).strip(), ""))
            continue
        if m:  # level 5/6 headings stay inside their parent section
            buf.append(clean_inline(m.group(2)))
            continue
        buf.append(clean_inline(raw))
    flush()

    for s in sections:
        s.text = re.sub(r"\n{3,}", "\n\n", s.text).strip()
    sections = [s for s in sections if s.text or s.heading]

    # merge tiny sections into their predecessor (or successor if first)
    merged: list[Section] = []
    for s in sections:
        if merged and words(s.text) < MIN_WORDS:
            prev = merged[-1]
            extra = (s.heading + ". " if s.heading else "") + s.text
            prev.text = (prev.text + "\n\n" + extra).strip()
        else:
            merged.append(s)
    if len(merged) > 1 and words(merged[0].text) < MIN_WORDS:
        first = merged.pop(0)
        merged[0].text = (first.text + "\n\n" + merged[0].text).strip()
        merged[0].heading = merged[0].heading or first.heading

    # split long sections on paragraph boundaries
    for s in merged:
        paras = [p.strip() for p in re.split(r"\n\s*\n", s.text) if p.strip()]
        cur: list[str] = []
        for p in paras:
            if cur and words(" ".join(cur + [p])) > MAX_WORDS:
                s.parts.append("\n\n".join(cur))
                cur = []
            cur.append(p)
        if cur:
            s.parts.append("\n\n".join(cur))
        if len(s.parts) > 1 and words(s.parts[-1]) < MIN_WORDS:
            tail = s.parts.pop()
            s.parts[-1] += "\n\n" + tail
    return merged


def words(s: str) -> int:
    return len(s.split())


def snippet(text: str, n: int = 220) -> str:
    flat = re.sub(r"\s+", " ", re.sub(r"\$\$?[^$]*\$\$?", "…", text)).strip()
    return flat if len(flat) <= n else flat[: n - 1].rsplit(" ", 1)[0] + "…"


def load_corpus():
    docs, chunks, hashes = [], [], {}
    for kind, route in SECTION_TYPES.items():
        for path in sorted((CONTENT / kind).glob("*.md")):
            raw = path.read_text(encoding="utf-8")
            hashes[str(path.relative_to(ROOT))] = hashlib.sha256(raw.encode()).hexdigest()
            m = FRONTMATTER.match(raw)
            meta = yaml.safe_load(m.group(1)) if m else {}
            body = m.group(2) if m else raw
            slug = meta.get("slug") or path.stem
            doc_id = f"{kind}/{slug}"
            title = str(meta.get("title") or slug)
            title = re.sub(r"\$([^$]*)\$", r"\1", title).replace("^", "").replace("{", "").replace("}", "")
            docs.append(
                {
                    "id": doc_id,
                    "kind": kind,
                    "title": title,
                    "href": route + slug,
                    "date": str(meta.get("date", "")),
                    "description": str(meta.get("description") or ""),
                }
            )
            seen: dict[str, int] = {}
            for sec in split_sections(doc_id, body):
                for pi, part in enumerate(sec.parts):
                    base = slugify(sec.heading) if sec.heading else "intro"
                    key = f"{base}-{pi}" if len(sec.parts) > 1 else base
                    seen[key] = seen.get(key, 0) + 1
                    if seen[key] > 1:
                        key = f"{key}-{seen[key]}"
                    head = f"{sec.heading}. " if sec.heading else ""
                    embed_text = f"{title}. {head}{part}"
                    chunks.append(
                        {
                            "id": f"{doc_id}#{key}",
                            "doc": len(docs) - 1,
                            "heading": sec.heading,
                            "snippet": snippet(part),
                            "words": words(part),
                            "_text": embed_text,
                            "_layout": f"{title}. {head}{part}" if LAYOUT_TITLE else f"{head}{part}",
                        }
                    )
    return docs, chunks, hashes


# ------------------------------------------------------------------- t-SNE --


def tsne_3d(X: np.ndarray, perplexity: float, iters: int, seed: int, frame_iters: set[int]):
    """Exact t-SNE (n is a few hundred, so O(n^2) is fine) that records frames."""
    n = X.shape[0]
    sq = np.sum(X * X, axis=1)
    D = np.maximum(sq[:, None] + sq[None, :] - 2 * X @ X.T, 0)
    target = math.log(perplexity)
    P = np.zeros((n, n))
    for i in range(n):
        lo, hi, beta = 0.0, np.inf, 1.0
        d = np.delete(D[i], i)
        for _ in range(64):
            p = np.exp(-(d - d.min()) * beta)
            sp = p.sum()
            H = math.log(sp) + beta * np.sum((d - d.min()) * p) / sp
            if abs(H - target) < 1e-5:
                break
            if H > target:
                lo = beta
                beta = beta * 2 if hi == np.inf else (beta + hi) / 2
            else:
                hi = beta
                beta = (beta + lo) / 2
        P[i, np.arange(n) != i] = p / sp
    P = (P + P.T) / (2 * n)
    P = np.maximum(P, 1e-12)

    rng = np.random.default_rng(seed)
    Y = rng.normal(0, 1e-4, (n, 3))
    V = np.zeros_like(Y)
    gains = np.ones_like(Y)
    exag_until, lr = 250, max(n / 12 / 4, 50.0)
    frames, kls = [], []
    for it in range(iters + 1):
        if it in frame_iters:
            frames.append(Y.copy())
        if it == iters:
            break
        exag = 12.0 if it < exag_until else 1.0
        sqY = np.sum(Y * Y, axis=1)
        num = 1.0 / (1.0 + np.maximum(sqY[:, None] + sqY[None, :] - 2 * Y @ Y.T, 0))
        np.fill_diagonal(num, 0)
        Q = np.maximum(num / num.sum(), 1e-12)
        W = (exag * P - Q) * num
        grad = 4 * (np.diag(W.sum(1)) - W) @ Y
        mom = 0.5 if it < exag_until else 0.8
        same = np.sign(grad) == np.sign(V)
        gains = np.where(same, gains * 0.8, gains + 0.2).clip(0.01)
        V = mom * V - lr * gains * grad
        Y = Y + V
        if it % 50 == 0 or it == iters - 1:
            kls.append((it, float(np.sum(P * np.log(P / Q)))))
    return frames, kls


def normalise(F: np.ndarray) -> np.ndarray:
    F = F - F.mean(0)
    r = np.sqrt((F * F).sum(1)).max()
    return F / (r if r > 0 else 1)


def procrustes_rotation(A: np.ndarray, B: np.ndarray) -> np.ndarray:
    """Rotation R (no scaling, reflections allowed) minimising ||A R - B||."""
    U, _, Vt = np.linalg.svd(A.T @ B)
    return U @ Vt


# ------------------------------------------------------------ static model --


def static_table(repo: str, dims: int):
    from model2vec import StaticModel

    model = StaticModel.from_pretrained(repo)
    E = np.asarray(model.embedding, dtype=np.float32)[:, :dims]
    scale = np.abs(E).max(1) / 127.0
    scale[scale == 0] = 1.0
    q = np.round(E / scale[:, None]).clip(-127, 127).astype(np.int8)
    vocab = [None] * E.shape[0]
    for tok, idx in model.tokenizer.get_vocab().items():
        vocab[idx] = tok
    unk = model.tokenizer.token_to_id("[UNK]")
    return model, q, scale.astype(np.float32), vocab, unk


def static_encode(model, q, scale, unk, texts: list[str]) -> np.ndarray:
    """Exactly what the browser does: tokenize, drop [UNK], mean, L2-normalise."""
    deq = q.astype(np.float32) * scale[:, None]
    out = np.zeros((len(texts), q.shape[1]), dtype=np.float32)
    for i, t in enumerate(texts):
        ids = model.tokenizer.encode(t, add_special_tokens=False).ids[:512]
        ids = [x for x in ids if x != unk]
        if not ids:
            continue
        v = deq[ids].mean(0)
        out[i] = v / (np.linalg.norm(v) or 1)
    return out


# -------------------------------------------------------------------- eval --


def rank_docs(qv: np.ndarray, C: np.ndarray, chunk_doc: np.ndarray, ndocs: int) -> np.ndarray:
    sims = C @ qv
    best = np.full(ndocs, -np.inf)
    np.maximum.at(best, chunk_doc, sims)
    return np.argsort(-best)


def evaluate(queries, docs, chunk_doc, strong_q, strong_c, variants):
    rows, summary = [], {}
    for name, (qv, cv) in variants.items():
        top1 = overlap = hit3 = 0
        for qi, query in enumerate(queries):
            ref = rank_docs(strong_q[qi], strong_c, chunk_doc, len(docs))[:5]
            got = rank_docs(qv[qi], cv, chunk_doc, len(docs))[:5]
            top1 += ref[0] == got[0]
            hit3 += ref[0] in got[:3]
            overlap += len(set(ref) & set(got)) / 5
            if name == "_rows":
                continue
            rows.append((name, query, [docs[i]["title"] for i in ref[:3]], [docs[i]["title"] for i in got[:3]]))
        n = len(queries)
        summary[name] = {"top1": top1 / n, "ref_top1_in_top3": hit3 / n, "overlap_at_5": overlap / n}
    return summary, rows


# -------------------------------------------------------------------- main --


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--search-model", default="potion-8M-128", choices=SEARCH_MODELS)
    ap.add_argument("--perplexity", type=float, default=15)
    ap.add_argument("--iters", type=int, default=1000)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--layout-title", action=argparse.BooleanOptionalAction, default=False,
                    help="prefix each section with its post title when embedding for the map")
    args = ap.parse_args()
    global LAYOUT_TITLE
    LAYOUT_TITLE = args.layout_title

    docs, chunks, hashes = load_corpus()
    texts = [c.pop("_text") for c in chunks]
    layout_texts = [c.pop("_layout") for c in chunks]
    chunk_doc = np.array([c["doc"] for c in chunks])
    print(f"{len(docs)} documents -> {len(chunks)} sections", flush=True)

    # strong embeddings -> layout
    from fastembed import TextEmbedding

    strong = TextEmbedding(STRONG_MODEL)
    S = embed_strong(strong, texts, "sections")
    SL = S if args.layout_title else embed_strong(strong, layout_texts, "sections (no title)")

    frame_iters = {0} | {int(round(x)) for x in np.geomspace(1, args.iters, 90)}
    frames, kls = tsne_3d(SL, args.perplexity, args.iters, args.seed, frame_iters)
    frames = [normalise(F) for F in frames]
    print("t-SNE KL:", ", ".join(f"{it}:{kl:.3f}" for it, kl in kls[::4]), f"final {kls[-1][1]:.3f}")

    # keep the map oriented like the previous build, so new posts don't spin it
    prev_path = OUT / "layout.json"
    keep_layout: dict | None = None
    if prev_path.exists():
        prev = json.loads(prev_path.read_text())
        prev_pos = {c["id"]: c["p"] for c in prev["chunks"]}
        shared = [i for i, c in enumerate(chunks) if c["id"] in prev_pos]
        if len(shared) >= 8:
            A = frames[-1][shared]
            B = np.array([prev_pos[chunks[i]["id"]] for i in shared])
            R = procrustes_rotation(A - A.mean(0), B - B.mean(0))
            frames = [F @ R for F in frames]
            print(f"aligned to previous layout on {len(shared)} shared sections")
            # Same sections and the same t-SNE result up to rounding: keep the
            # committed layout and trajectory byte-for-byte, so a rebuild with
            # no real change leaves no diff.
            same_ids = [c["id"] for c in chunks] == [c["id"] for c in prev["chunks"]]
            if same_ids and np.abs(frames[-1] - B).max() < 1e-3:
                keep_layout = prev_pos
                print("layout unchanged; keeping layout positions and trajectory.bin")

    # neighbour edges, measured in the original embedding space
    sims = SL @ SL.T
    np.fill_diagonal(sims, -1)
    edges = set()
    for i in range(len(chunks)):
        for j in np.argsort(-sims[i])[:3]:
            edges.add((min(i, int(j)), max(i, int(j))))

    # topics: nearest seed centroid
    topic_cfg = json.loads((HERE / "topics.json").read_text())["topics"]
    doc_index = {d["id"]: i for i, d in enumerate(docs)}
    centroids = []
    for t in topic_cfg:
        idx = [doc_index[s] for s in t["seeds"] if s in doc_index]
        missing = [s for s in t["seeds"] if s not in doc_index]
        if missing:
            print(f"warning: topic {t['id']} has unknown seeds {missing}")
        v = S[np.isin(chunk_doc, idx)].mean(0)
        centroids.append(v / np.linalg.norm(v))
    seed_topic = {doc_index[s]: ti for ti, t in enumerate(topic_cfg) for s in t["seeds"] if s in doc_index}
    doc_topic = {}
    for di in range(len(docs)):
        if di in seed_topic:
            doc_topic[di] = seed_topic[di]
        else:
            v = S[chunk_doc == di].mean(0)
            doc_topic[di] = int(np.argmax(np.array(centroids) @ v))
    chunk_topic = np.array([doc_topic[d] for d in chunk_doc])
    for d in docs:
        d["topic"] = doc_topic[doc_index[d["id"]]]

    # static search model
    queries = json.loads((HERE / "eval_queries.json").read_text())["queries"]
    strong_q = embed_strong(strong, [BGE_QUERY_PREFIX + q for q in queries], "eval queries")

    variants, tables = {}, {}
    for name, (repo, dims) in SEARCH_MODELS.items():
        model, q, scale, vocab, unk = static_table(repo, dims)
        tables[name] = (model, q, scale, vocab, unk)
        variants[name] = (static_encode(model, q, scale, unk, queries), static_encode(model, q, scale, unk, texts))
    summary, rows = evaluate(queries, docs, chunk_doc, strong_q, S, variants)

    # ------------------------------------------------------------ write out
    OUT.mkdir(parents=True, exist_ok=True)
    final = frames[-1]
    for i, c in enumerate(chunks):
        c["p"] = keep_layout[c["id"]] if keep_layout else [round(float(x), 4) for x in final[i]]
        c["topic"] = int(chunk_topic[i])

    model, q, scale, vocab, unk = tables[args.search_model]
    _, corpus_static = variants[args.search_model]

    layout = {
        "version": 1,
        "topics": [{"id": t["id"], "label": t["label"]} for t in topic_cfg],
        "docs": docs,
        "chunks": chunks,
        "edges": sorted(edges),
    }
    (OUT / "layout.json").write_text(json.dumps(layout, ensure_ascii=False, separators=(",", ":")))

    # trajectory: header (frames, points) + per-frame float32 iteration, then int16 xyz
    if not keep_layout:
        with open(OUT / "trajectory.bin", "wb") as f:
            f.write(struct.pack("<II", len(frames), len(chunks)))
            its = sorted(frame_iters)
            f.write(np.array(its, dtype=np.float32).tobytes())
            for F in frames:
                f.write(np.round(F.clip(-1, 1) * 32767).astype(np.int16).tobytes())

    # search: corpus vectors (int8, unit length * 127)
    (OUT / "search-vectors.bin").write_bytes(np.round(corpus_static * 127).astype(np.int8).tobytes())
    # static model: per-row float32 scales, then int8 table
    with open(OUT / "search-model.bin", "wb") as f:
        f.write(scale.tobytes())
        f.write(q.tobytes())
    (OUT / "search-vocab.txt").write_text("\n".join(vocab), encoding="utf-8")

    manifest = {
        "version": 1,
        "strongModel": STRONG_MODEL,
        "searchModel": {"name": args.search_model, "repo": SEARCH_MODELS[args.search_model][0], "vocab": q.shape[0], "dims": q.shape[1], "unkId": unk},
        "sections": len(chunks),
        "frames": len(frames),
        "tsne": {"perplexity": args.perplexity, "iters": args.iters, "seed": args.seed, "finalKL": kls[-1][1]},
        "sources": hashes,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2))

    # browser parity fixture: the JS tokenizer must reproduce these vectors
    probe = queries + [
        "Nesterov's momentum, naïvely",
        "PPO's KL-penalty (β=0.01) vs. clipping",
        "UNK-ish: ∮ ⊗ 🤖 words",
        "Ünïcödé ÀÉÎÕÜ straße façade",
        "CJK 中文字符 mixed with 日本語 text",
        "tabs\tand\nnewlines\r\nand\u00a0nbsp\u200bzero-width",
        "e^{i\\pi} + 1 = 0; f(x)=∑_{k}x_k — “quotes” ‘and’ «guillemets»",
        "a" * 120 + " supercalifragilisticexpialidocious",
        "",
    ]
    encode_ids = lambda t: [x for x in model.tokenizer.encode(t, add_special_tokens=False).ids if x != unk]
    fixture = {
        "model": args.search_model,
        # token ids only, for every section snippet: broad coverage of real text
        "sections": [{"text": c["snippet"], "ids": encode_ids(c["snippet"])} for c in chunks],
        "cases": [
            {
                "text": t,
                "ids": encode_ids(t),
                "vector": [round(float(x), 6) for x in v],
            }
            for t, v in zip(probe, static_encode(model, q, scale, unk, probe))
        ],
    }
    (HERE / "parity-fixture.json").write_text(json.dumps(fixture))

    write_report(summary, rows, args, len(docs), len(chunks), kls)
    print("search model comparison (vs bge-base, doc level):")
    for name, s in summary.items():
        print(f"  {name:14s} top1 {s['top1']:.0%}  ref-top1-in-top3 {s['ref_top1_in_top3']:.0%}  overlap@5 {s['overlap_at_5']:.0%}")
    sizes = {p.name: p.stat().st_size for p in OUT.iterdir()}
    print("artifacts:", ", ".join(f"{k} {v / 1024:.0f} KB" for k, v in sorted(sizes.items())))


def write_report(summary, rows, args, ndocs, nchunks, kls):
    lines = [
        "# Latent space: search model check",
        "",
        "Generated by `scripts/latent/build_latent.py`. The map uses bge-base embeddings; visitor",
        "search uses a static Model2Vec table that runs in the browser. This compares which posts",
        "each static variant ranks highest against bge-base, at the document level.",
        "",
        f"Corpus: {ndocs} documents, {nchunks} sections. Shipped search model: `{args.search_model}`.",
        f"t-SNE: perplexity {args.perplexity}, {args.iters} iterations, final KL {kls[-1][1]:.3f}.",
        "",
        "| variant | top-1 agrees | bge top-1 in top 3 | overlap of top 5 |",
        "|---|---|---|---|",
    ]
    for name, s in summary.items():
        lines.append(f"| {name} | {s['top1']:.0%} | {s['ref_top1_in_top3']:.0%} | {s['overlap_at_5']:.0%} |")
    lines += ["", f"## Per-query top 3 (bge-base vs `{args.search_model}`)", "", "| query | bge-base | static |", "|---|---|---|"]
    for name, query, ref, got in rows:
        if name != args.search_model:
            continue
        mark = "" if ref[0] == got[0] else " ⚠"
        lines.append(f"| {query}{mark} | {'<br>'.join(ref)} | {'<br>'.join(got)} |")
    (HERE / "eval-report.md").write_text("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
