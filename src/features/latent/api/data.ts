// Loaders for the latent-space map built by scripts/latent/build_latent.py.
// Everything is fetched from /latent/ on demand and cached for the session.

import {
	embedStatic,
	normalize,
	WordPiece,
} from "@/features/latent/utils/tokenizer";

export interface LatentTopic {
	id: string;
	label: string;
}

export interface LatentDoc {
	id: string;
	kind: "blog" | "projects" | "talks";
	title: string;
	href: string;
	date: string;
	description: string;
	/** Index into `topics`. */
	topic: number;
}

export interface LatentChunk {
	id: string;
	/** Index into `docs`. */
	doc: number;
	heading: string | null;
	snippet: string;
	words: number;
	/** Final 3D position, each coordinate in [-1, 1]. */
	p: [number, number, number];
	topic: number;
}

export interface LatentLayout {
	version: number;
	topics: LatentTopic[];
	docs: LatentDoc[];
	chunks: LatentChunk[];
	/** Pairs of chunk indices: each section's nearest neighbours. */
	edges: [number, number][];
}

export interface LatentTrajectory {
	/** t-SNE iteration number of each frame. */
	iterations: Float32Array;
	/** One array per frame: xyz for every chunk, as int16 / 32767. */
	frames: Int16Array[];
	points: number;
}

interface Manifest {
	searchModel: { name: string; vocab: number; dims: number; unkId: number };
	sections: number;
}

const BASE = "/latent";
const cache = new Map<string, Promise<unknown>>();

function once<T>(key: string, load: () => Promise<T>): Promise<T> {
	let p = cache.get(key) as Promise<T> | undefined;
	if (!p) {
		p = load();
		// a failed load (offline, say) should be retried next time
		p.catch(() => cache.delete(key));
		cache.set(key, p);
	}
	return p;
}

async function fetchOk(path: string): Promise<Response> {
	const res = await fetch(`${BASE}/${path}`);
	if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
	return res;
}

export const loadLayout = () =>
	once(
		"layout",
		async () => (await fetchOk("layout.json")).json() as Promise<LatentLayout>,
	);

const loadManifest = () =>
	once(
		"manifest",
		async () => (await fetchOk("manifest.json")).json() as Promise<Manifest>,
	);

export const loadTrajectory = () =>
	once("trajectory", async (): Promise<LatentTrajectory> => {
		const buf = await (await fetchOk("trajectory.bin")).arrayBuffer();
		const view = new DataView(buf);
		const count = view.getUint32(0, true);
		const points = view.getUint32(4, true);
		const iterations = new Float32Array(buf.slice(8, 8 + 4 * count));
		const start = 8 + 4 * count;
		const size = points * 3;
		const frames = Array.from(
			{ length: count },
			(_, f) =>
				new Int16Array(
					buf.slice(start + f * size * 2, start + (f + 1) * size * 2),
				),
		);
		return { iterations, frames, points };
	});

export const STOP_WORDS = new Set(
	"the a an and or of to in on for with how what which is are do does i my me you it this that can should why when where who use using about into from by s make making best tell show find give please".split(
		" ",
	),
);

export function wordsOf(text: string) {
	return new Set(normalize(text).match(/\b[a-z0-9]*[a-z][a-z0-9]*\b/g) ?? []);
}

// Titles, headings and topic labels are strong signals, even for short
// technical terms. A stray word from an excerpt is weaker evidence.
function buildQueryFilter(layout: LatentLayout) {
	const labels = wordsOf(
		[
			...layout.topics.map((t) => t.label),
			...layout.docs.map((d) => d.title),
			...layout.chunks.map((c) => c.heading),
		].join(" "),
	);
	const excerpts = wordsOf(
		[
			...layout.docs.map((d) => d.description),
			...layout.chunks.map((c) => c.snippet),
		].join(" "),
	);

	// Some subjects appear only as abbreviations in the short excerpts.
	for (const [abbreviation, meaning] of Object.entries({
		mlb: "major league baseball",
		nhl: "national hockey league",
		ai: "artificial intelligence",
		llm: "large language model",
	})) {
		if (labels.has(abbreviation) || excerpts.has(abbreviation)) {
			for (const word of wordsOf(meaning)) excerpts.add(word);
		}
	}

	return (query: string) => {
		const terms = [...wordsOf(query)].filter((w) => !STOP_WORDS.has(w));
		if (!terms.length) return false;
		let matches = 0;
		for (const term of terms) {
			if (labels.has(term)) return true;
			// "bayes" can match "bayesian", but a nonsense suffix cannot
			// match just because its first five characters were familiar.
			if (term.length >= 5) {
				for (const label of labels) if (label.startsWith(term)) return true;
			}
			if (excerpts.has(term)) matches++;
		}
		return matches * 2 >= terms.length;
	};
}

export interface SearchHit {
	doc: number;
	/** Best-matching section of the doc. */
	chunk: number;
	score: number;
}

export interface SearchResult {
	/** Documents, best first (a doc scores as its best section). */
	docs: SearchHit[];
	/** Cosine similarity of every section to the query. */
	sectionScores: Float32Array;
}

export interface LatentSearch {
	search(query: string, limit?: number): SearchResult | null;
}

/**
 * The in-browser search model (~4 MB). Load it when someone starts to search,
 * not with the map.
 */
export const loadSearch = () =>
	once("search", async (): Promise<LatentSearch> => {
		const [manifest, layout, vocabText, modelBuf, vectorsBuf] =
			await Promise.all([
				loadManifest(),
				loadLayout(),
				fetchOk("search-vocab.txt").then((r) => r.text()),
				fetchOk("search-model.bin").then((r) => r.arrayBuffer()),
				fetchOk("search-vectors.bin").then((r) => r.arrayBuffer()),
			]);
		const { vocab: size, dims } = manifest.searchModel;
		const vocab = vocabText.replace(/\n$/, "").split("\n");
		if (vocab.length !== size)
			throw new Error("search vocab does not match the manifest");
		const tokenizer = new WordPiece(vocab);
		const isRelevant = buildQueryFilter(layout);
		// Short terms alone have other meanings in the static model.
		const expanded = new Map([
			["rl", "reinforcement learning"],
			["ml", "machine learning"],
			["l1", "L1 regularization"],
		]);
		const scales = new Float32Array(modelBuf, 0, size);
		const rows = new Int8Array(modelBuf, size * 4, size * dims);
		const sections = new Int8Array(vectorsBuf);
		const n = layout.chunks.length;
		if (sections.length !== n * dims)
			throw new Error("search vectors do not match the layout");

		return {
			search(query, limit = 6) {
				// The model always finds neighbours, even for nonsense.
				if (!isRelevant(query)) return null;
				const text = expanded.get(query.trim().toLowerCase()) ?? query;
				const q = embedStatic(tokenizer, rows, scales, dims, text);
				if (!q.some((x) => x !== 0)) return null; // nothing the model knows
				const sectionScores = new Float32Array(n);
				for (let i = 0; i < n; i++) {
					let dot = 0;
					const base = i * dims;
					for (let j = 0; j < dims; j++) dot += q[j] * sections[base + j];
					sectionScores[i] = dot / 127;
				}
				const best = new Map<number, SearchHit>();
				layout.chunks.forEach((c, i) => {
					const hit = best.get(c.doc);
					if (!hit || sectionScores[i] > hit.score)
						best.set(c.doc, { doc: c.doc, chunk: i, score: sectionScores[i] });
				});
				const docs = [...best.values()]
					.sort((a, b) => b.score - a.score)
					.slice(0, limit);
				return { docs, sectionScores };
			},
		};
	});
