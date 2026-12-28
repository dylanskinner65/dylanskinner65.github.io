// Finds posts by the words in their titles and section headings. It needs only
// the layout the map already has, so it answers before the search model loads.

import { type LatentLayout, STOP_WORDS } from "@/features/latent/api/data";
import { wordings, words } from "@/lib/search-terms";

export interface TitleMatch {
	/** Index into `docs`. */
	doc: number;
	/** The section whose heading matches best, or the first one. */
	chunk: number;
}

const MAX_RESULTS = 6;
// Title matches come first, and leave room for posts that only mean the same.
const MAX_TITLES = 3;

const wordSet = (text: string) => new Set(words(text).split(" "));

// A title or heading in plain words, without the names of any TeX commands.
const plain = (text: string | null) =>
	words((text ?? "").replace(/\\[a-z]+/gi, " "));

type Score = { score: number; missing: number };

const rank = (a: Score, b: Score) => a.missing - b.missing || b.score - a.score;

/** 2 for the whole word, 1 for the start of one, 0 for neither. */
function strength(term: string, among: Set<string>) {
	if (among.has(term)) return 2;
	// Two letters start too many words to mean anything.
	if (term.length < 3) return 0;
	for (const word of among) if (word.startsWith(term)) return 1;
	return 0;
}

/**
 * Returns a search over one layout: best match first, one per document. "RL"
 * and "reinforcement learning" give the same list, led by the full name. Only
 * a title typed in full comes before that.
 *
 * Every word must match. With `partial`, for when there is no model, half of
 * them will do if no title has them all.
 */
export function titleMatcher(layout: LatentLayout) {
	const titles = layout.docs.map((d) => wordSet(plain(d.title)));
	const headings = layout.chunks.map((c) => wordSet(plain(c.heading)));

	function match(phrase: string, partial: boolean): TitleMatch[] {
		const terms = [...wordSet(phrase)].filter((w) => w && !STOP_WORDS.has(w));
		if (!terms.length) return [];
		const inTitle = titles.map((title) => terms.map((t) => strength(t, title)));
		const best = new Map<number, TitleMatch & Score & { section: number }>();
		layout.chunks.forEach(({ doc }, chunk) => {
			let score = 0;
			let missing = 0;
			const inHeading = terms.map((t) => strength(t, headings[chunk]));
			for (const [i, term] of terms.entries()) {
				// A title says more about a post than one of its headings.
				const title = inTitle[doc][i];
				const found = title ? title + 2 : inHeading[i];
				if (!found) missing++;
				score += found;
			}
			if (missing > (partial ? terms.length / 2 : 0)) return;
			// Between equals, the title with the fewest other words wins.
			score += 1 / (titles[doc].size + 1);
			// When the title has the words, every section scores the same. The one
			// whose heading has them all too is where to start reading. It only
			// picks the section, not the order of the posts.
			const section = inHeading.every(Boolean)
				? inHeading.reduce((sum, s) => sum + s, 0)
				: 0;
			const next = { doc, chunk, score, missing, section };
			const previous = best.get(doc);
			if (!previous || (rank(previous, next) || section - previous.section) > 0)
				best.set(doc, next);
		});
		return [...best.values()]
			.sort(rank)
			.map(({ doc, chunk }) => ({ doc, chunk }));
	}

	/** Posts whose whole title was typed, which open at their start. */
	function named(query: string): TitleMatch[] {
		const asked = words(query);
		return layout.docs.flatMap(({ title }, doc) =>
			plain(title) === asked
				? [{ doc, chunk: layout.chunks.findIndex((c) => c.doc === doc) }]
				: [],
		);
	}

	/**
	 * A heading typed in full opens its section, even when another wording of
	 * the query found the post first. A post's own title still opens its start.
	 */
	function atHeading(hit: TitleMatch, query: string): TitleMatch {
		const asked = words(query);
		if (plain(layout.docs[hit.doc].title) === asked) return hit;
		const chunk = layout.chunks.findIndex(
			(c) => c.doc === hit.doc && plain(c.heading) === asked,
		);
		return chunk < 0 ? hit : { ...hit, chunk };
	}

	return (query: string, partial = false): TitleMatch[] => {
		const phrases = [...wordings(query), query];
		const full = unique([
			...named(query),
			...phrases.flatMap((phrase) => match(phrase, false)),
		]).map((hit) => atHeading(hit, query));
		return full.length || !partial
			? full
			: unique(phrases.flatMap((phrase) => match(phrase, true)));
	};
}

/** The first match for each document. */
function unique(matches: TitleMatch[]): TitleMatch[] {
	const seen = new Set<number>();
	return matches.filter(({ doc }) => !seen.has(doc) && seen.add(doc));
}

/**
 * The list on the screen, whose first row Enter opens. Title matches keep
 * their places when the model's suggestions arrive or fail to, so neither the
 * first result nor a focused one changes under the reader.
 */
export function mergeResults(
	titles: TitleMatch[],
	related: TitleMatch[] = [],
	failed = false,
): TitleMatch[] {
	const lead = titles.slice(0, failed ? MAX_RESULTS : MAX_TITLES);
	return unique([...lead, ...related])
		.slice(0, MAX_RESULTS)
		.map(({ doc, chunk }) => ({ doc, chunk }));
}
