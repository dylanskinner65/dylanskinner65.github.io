// Finds posts by the words in their titles and section headings. It needs only
// the layout the map already has, so it answers before the search model loads.

import {
	type LatentLayout,
	STOP_WORDS,
	wordsOf,
} from "@/features/latent/api/data";

export interface TitleMatch {
	/** Index into `docs`. */
	doc: number;
	/** The section whose heading matched, or the first one. */
	chunk: number;
}

// Words of a title, without the names of any TeX commands in it.
const titleWords = (text: string | null) =>
	wordsOf((text ?? "").replace(/\\[a-z]+/gi, " "));

type Score = { score: number; missing: number };

const rank = (a: Score, b: Score) => a.missing - b.missing || b.score - a.score;

/** 2 for the whole word, 1 for the start of one, 0 for neither. */
function strength(term: string, words: Set<string>) {
	if (words.has(term)) return 2;
	// Two letters start too many words to mean anything.
	if (term.length < 3) return 0;
	for (const word of words) if (word.startsWith(term)) return 1;
	return 0;
}

/**
 * Returns a search over one layout: best match first, one per document. Every
 * word must match, or half of them with `partial`, for when there is no model.
 */
export function titleMatcher(layout: LatentLayout) {
	const titles = layout.docs.map((d) => titleWords(d.title));
	const headings = layout.chunks.map((c) => titleWords(c.heading));

	return (query: string, partial = false): TitleMatch[] => {
		const terms = [...wordsOf(query)].filter((w) => !STOP_WORDS.has(w));
		if (!terms.length) return [];
		const inTitle = titles.map((words) => terms.map((t) => strength(t, words)));
		const best = new Map<number, TitleMatch & Score>();
		layout.chunks.forEach(({ doc }, chunk) => {
			let score = 0;
			let missing = 0;
			for (const [i, term] of terms.entries()) {
				// A title says more about a post than one of its headings.
				const title = inTitle[doc][i];
				const found = title ? title + 2 : strength(term, headings[chunk]);
				if (!found) missing++;
				score += found;
			}
			if (missing > (partial ? terms.length / 2 : 0)) return;
			// Between equals, the title with the fewest other words wins.
			score += 1 / (titles[doc].size + 1);
			const previous = best.get(doc);
			if (!previous || rank(previous, { score, missing }) > 0)
				best.set(doc, { doc, chunk, score, missing });
		});
		return [...best.values()]
			.sort(rank)
			.map(({ doc, chunk }) => ({ doc, chunk }));
	};
}
