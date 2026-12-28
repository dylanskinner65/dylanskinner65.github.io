// Finds posts by the words in their titles and section headings. It needs only
// the layout the map already has, so it answers before the search model loads.

import { type LatentLayout, STOP_WORDS } from "@/features/latent/api/data";
import { headingId } from "@/lib/heading-id";
import { wordings, words } from "@/lib/search-terms";

export interface TitleMatch {
	/** Index into `docs`. */
	doc: number;
	/** The section whose heading matches best, or the first one. */
	chunk: number;
	/** Whether the search found that section, and not only the document. */
	section: boolean;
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
 * a title typed in full comes before that, then a heading typed in full.
 *
 * Every word must match. With `partial`, for when there is no model, half of
 * them will do if no title has them all.
 */
export function titleMatcher(layout: LatentLayout) {
	const fullTitles = layout.docs.map((d) => plain(d.title));
	const fullHeadings = layout.chunks.map((c) => plain(c.heading));
	const titles = fullTitles.map(wordSet);
	const headings = fullHeadings.map(wordSet);

	function match(phrase: string, partial: boolean): TitleMatch[] {
		const terms = [...wordSet(phrase)].filter((w) => w && !STOP_WORDS.has(w));
		if (!terms.length) return [];
		const inTitle = titles.map((title) => terms.map((t) => strength(t, title)));
		const best = new Map<number, TitleMatch & Score & { whole: number }>();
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
			const whole = inHeading.every(Boolean)
				? inHeading.reduce((sum, s) => sum + s, 0)
				: 0;
			const section =
				whole > 0 || inHeading.some((s, i) => s > 0 && !inTitle[doc][i]);
			const next = { doc, chunk, section, score, missing, whole };
			const previous = best.get(doc);
			if (!previous || (rank(previous, next) || whole - previous.whole) > 0)
				best.set(doc, next);
		});
		return [...best.values()]
			.sort(rank)
			.map(({ doc, chunk, section }) => ({ doc, chunk, section }));
	}

	/**
	 * What was typed in full: titles, which open their post at its start, then
	 * headings, which open the first section with that name.
	 */
	function named(query: string): TitleMatch[] {
		const asked = plain(query);
		if (!asked) return [];
		const hits = layout.chunks.map(({ doc }, chunk) => ({ doc, chunk }));
		return [
			...hits
				.filter(({ doc }) => fullTitles[doc] === asked)
				.map((hit) => ({ ...hit, section: false })),
			...hits
				.filter(({ chunk }) => fullHeadings[chunk] === asked)
				.map((hit) => ({ ...hit, section: true })),
		];
	}

	return (query: string, partial = false): TitleMatch[] => {
		const phrases = [...wordings(query), query];
		const full = unique([
			...named(query),
			...phrases.flatMap((phrase) => match(phrase, false)),
		]);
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
	related: { doc: number; chunk: number }[] = [],
	failed = false,
): TitleMatch[] {
	const lead = titles.slice(0, failed ? MAX_RESULTS : MAX_TITLES);
	// The model compares sections, so each of its suggestions is one.
	const sections = related.map(({ doc, chunk }) => ({
		doc,
		chunk,
		section: true,
	}));
	return unique([...lead, ...sections]).slice(0, MAX_RESULTS);
}

/** The address of a section in its post, or of the post if it has no heading. */
export function sectionHref({ docs, chunks }: LatentLayout, chunk: number) {
	const { doc, heading } = chunks[chunk];
	if (!heading) return docs[doc].href;
	const id = headingId(heading);
	// Headings can repeat in a post. A long section is several chunks in a row,
	// and so are two sections in a row with one name. The layout can't tell those
	// apart, so tests/heading-ids.test.mjs rejects an article that has them.
	const nth = chunks.filter(
		(c, i) =>
			i <= chunk &&
			c.doc === doc &&
			headingId(c.heading ?? "") === id &&
			(chunks[i - 1]?.doc !== doc || chunks[i - 1].heading !== c.heading),
	).length;
	return `${docs[doc].href}#${headingId(heading, nth)}`;
}

/** Where a result leads: its section if the search found one, or the post. */
export const hrefFor = (
	layout: LatentLayout,
	{ doc, chunk, section }: TitleMatch,
) => (section ? sectionHref(layout, chunk) : layout.docs[doc].href);
