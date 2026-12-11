// Check that the browser tokenizer and embedding (src/features/latent/utils/tokenizer.ts)
// reproduce what Python computed in scripts/latent/build_latent.py.
//
//   node scripts/latent/check_parity.mjs     (Node 22.18+ runs the .ts import)
//
// Compares token ids for every section snippet and every probe string, and the
// embedded vectors for the probes. Exits non-zero on any mismatch.

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
	embedStatic,
	WordPiece,
} from "../../src/features/latent/utils/tokenizer.ts";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const fixture = JSON.parse(
	readFileSync(resolve(here, "parity-fixture.json"), "utf-8"),
);
const manifest = JSON.parse(
	readFileSync(resolve(root, "public/latent/manifest.json"), "utf-8"),
);
const { vocab: vocabSize, dims } = manifest.searchModel;

const vocab = readFileSync(
	resolve(root, "public/latent/search-vocab.txt"),
	"utf-8",
)
	.replace(/\n$/, "")
	.split("\n");
if (vocab.length !== vocabSize)
	throw new Error(
		`vocab has ${vocab.length} tokens, manifest says ${vocabSize}`,
	);

const bin = readFileSync(resolve(root, "public/latent/search-model.bin"));
const buf = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);
const scales = new Float32Array(buf, 0, vocabSize);
const rows = new Int8Array(buf, vocabSize * 4, vocabSize * dims);

const tok = new WordPiece(vocab);
const encode = (t) => tok.encode(t).filter((id) => id !== tok.unkId);
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

let failures = 0;
const fail = (what, text, detail) => {
	failures++;
	if (failures <= 10)
		console.error(
			`✗ ${what}: ${JSON.stringify(text).slice(0, 90)}\n  ${detail}`,
		);
};

for (const s of fixture.sections) {
	const got = encode(s.text);
	if (!same(got, s.ids))
		fail(
			"section ids",
			s.text,
			`want ${s.ids.slice(0, 12)}… got ${got.slice(0, 12)}…`,
		);
}

let worst = 0;
for (const c of fixture.cases) {
	const got = encode(c.text);
	if (!same(got, c.ids)) fail("probe ids", c.text, `want ${c.ids} got ${got}`);
	const v = embedStatic(tok, rows, scales, dims, c.text);
	const err = Math.max(...c.vector.map((x, i) => Math.abs(x - v[i])));
	worst = Math.max(worst, err);
	if (err > 1e-4) fail("probe vector", c.text, `max abs diff ${err}`);
}

const total = fixture.sections.length + fixture.cases.length;
if (failures) {
	console.error(`\n${failures} mismatches out of ${total} strings`);
	process.exit(1);
}
console.log(
	`✓ ${fixture.sections.length} section snippets and ${fixture.cases.length} probes match (worst vector diff ${worst.toExponential(1)})`,
);
