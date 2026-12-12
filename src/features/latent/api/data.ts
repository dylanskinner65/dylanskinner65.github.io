// Loaders for the latent-space map built by scripts/latent/build_latent.py.
// Everything is fetched from /latent/ on demand and cached for the session.

import { embedStatic, WordPiece } from "@/features/latent/utils/tokenizer";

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

const STOP_WORDS = new Set(
	"the a an and or of to in on for with how what which is are do does i my me you it this that can should why when where who use using about into from by".split(
		" ",
	),
);

const wordsOf = (text: string) =>
	new Set(text.toLowerCase().match(/[a-z][a-z0-9]+/g) ?? []);

/**
 * True when a content word of the query (3+ letters, not a stop word) starts
 * the same way as a word on the site. Five-letter prefixes let "bayes" match
 * "bayesian" and "knots" match "knot". Checked on scripts/latent/eval_queries.json
 * plus everyday queries: every real query passes; gibberish and off-topic ones
 * ("zzqxv", "banana bread recipe", "lorem ipsum") don't.
 */
function sharesAWord(query: string, siteWords: Set<string>) {
	const words = [...wordsOf(query)].filter(
		(w) => w.length >= 3 && !STOP_WORDS.has(w),
	);
	return words.some((w) => {
		const prefix = w.slice(0, 5);
		for (const s of siteWords) if (s.startsWith(prefix)) return true;
		return false;
	});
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
		const siteWords = wordsOf(
			[
				...layout.docs.map((d) => `${d.title} ${d.description ?? ""}`),
				...layout.chunks.map((c) => `${c.heading ?? ""} ${c.snippet}`),
			].join(" "),
		);
		const scales = new Float32Array(modelBuf, 0, size);
		const rows = new Int8Array(modelBuf, size * 4, size * dims);
		const sections = new Int8Array(vectorsBuf);
		const n = layout.chunks.length;
		if (sections.length !== n * dims)
			throw new Error("search vectors do not match the layout");

		return {
			search(query, limit = 6) {
				// The static model returns confident-looking neighbours for any
				// string, gibberish included. Only search when the query shares at
				// least one word with the site (the "nothing close" state otherwise).
				if (!sharesAWord(query, siteWords)) return null;
				const q = embedStatic(tokenizer, rows, scales, dims, query);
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
