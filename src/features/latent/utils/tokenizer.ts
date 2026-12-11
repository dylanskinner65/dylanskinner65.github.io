// A WordPiece tokenizer matching the Hugging Face `tokenizers` setup that
// Model2Vec's potion models ship with (BertNormalizer with lowercase and
// strip_accents unset, BertPreTokenizer, WordPiece with "##" continuations).
// scripts/latent/check_parity.mjs checks it against ids produced in Python.
//
// No imports on purpose: Node runs this file directly for the parity check.

const MAX_CHARS_PER_WORD = 100;

// BertNormalizer `clean_text`: drop NUL, U+FFFD and "other" characters
// (Unicode category C*, except tab/newline/CR), and turn whitespace into a
// plain space.
const CONTROL = /[\p{C}]/u;
const WHITESPACE = /\s/u;

function isChinese(cp: number): boolean {
	return (
		(cp >= 0x4e00 && cp <= 0x9fff) ||
		(cp >= 0x3400 && cp <= 0x4dbf) ||
		(cp >= 0x20000 && cp <= 0x2a6df) ||
		(cp >= 0x2a700 && cp <= 0x2b73f) ||
		(cp >= 0x2b740 && cp <= 0x2b81f) ||
		(cp >= 0x2b920 && cp <= 0x2ceaf) ||
		(cp >= 0xf900 && cp <= 0xfaff) ||
		(cp >= 0x2f800 && cp <= 0x2fa1f)
	);
}

export function normalize(text: string): string {
	let out = "";
	for (const ch of text) {
		const cp = ch.codePointAt(0) ?? 0;
		if (ch === "\t" || ch === "\n" || ch === "\r") {
			out += " ";
			continue;
		}
		if (cp === 0 || cp === 0xfffd || CONTROL.test(ch)) continue;
		if (WHITESPACE.test(ch)) {
			out += " ";
			continue;
		}
		out += isChinese(cp) ? ` ${ch} ` : ch;
	}
	// strip_accents follows lowercase when unset: NFD, then drop
	// non-spacing marks (category Mn), then lowercase.
	return out
		.normalize("NFD")
		.replace(/\p{Mn}/gu, "")
		.toLowerCase();
}

// BertPreTokenizer: split on whitespace, and give every punctuation character
// (ASCII punctuation or Unicode category P*) a word of its own.
const PUNCT = /[!-/:-@[-`{-~\p{P}]/u;

export function preTokenize(text: string): string[] {
	const words: string[] = [];
	let cur = "";
	for (const ch of text) {
		if (WHITESPACE.test(ch)) {
			if (cur) words.push(cur);
			cur = "";
		} else if (PUNCT.test(ch)) {
			if (cur) words.push(cur);
			words.push(ch);
			cur = "";
		} else {
			cur += ch;
		}
	}
	if (cur) words.push(cur);
	return words;
}

export class WordPiece {
	private readonly ids: Map<string, number>;
	readonly unkId: number;

	constructor(vocab: string[], unkToken = "[UNK]") {
		this.ids = new Map(vocab.map((token, id) => [token, id]));
		const unk = this.ids.get(unkToken);
		if (unk === undefined) throw new Error(`vocab has no ${unkToken}`);
		this.unkId = unk;
	}

	/** Token ids for `text`, without [CLS]/[SEP]; unknown words become [UNK]. */
	encode(text: string): number[] {
		const out: number[] = [];
		for (const word of preTokenize(normalize(text))) {
			const chars = Array.from(word);
			if (chars.length > MAX_CHARS_PER_WORD) {
				out.push(this.unkId);
				continue;
			}
			const pieces: number[] = [];
			let start = 0;
			let bad = false;
			while (start < chars.length) {
				let end = chars.length;
				let found: number | undefined;
				while (start < end) {
					const sub =
						(start > 0 ? "##" : "") + chars.slice(start, end).join("");
					found = this.ids.get(sub);
					if (found !== undefined) break;
					end--;
				}
				if (found === undefined) {
					bad = true;
					break;
				}
				pieces.push(found);
				start = end;
			}
			if (bad) out.push(this.unkId);
			else out.push(...pieces);
		}
		return out;
	}
}

/**
 * Embed `text` with a quantized static model: mean of the token rows
 * (dropping [UNK], first 512 tokens), L2-normalised. Mirrors
 * `static_encode` in scripts/latent/build_latent.py.
 */
export function embedStatic(
	tokenizer: WordPiece,
	rows: Int8Array,
	scales: Float32Array,
	dims: number,
	text: string,
): Float32Array {
	const v = new Float32Array(dims);
	const ids = tokenizer
		.encode(text)
		.slice(0, 512)
		.filter((id) => id !== tokenizer.unkId);
	if (!ids.length) return v;
	for (const id of ids) {
		const s = scales[id];
		const base = id * dims;
		for (let j = 0; j < dims; j++) v[j] += rows[base + j] * s;
	}
	let norm = 0;
	for (let j = 0; j < dims; j++) norm += v[j] * v[j];
	norm = Math.sqrt(norm) || 1;
	for (let j = 0; j < dims; j++) v[j] /= norm;
	return v;
}
