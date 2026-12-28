import Fuse from "fuse.js";
import type { ContentWithBody } from "@/lib/content";
import { abbreviations, wordings, words } from "@/lib/search-terms";

export type SearchDocument = ContentWithBody & {
	kind: "blog" | "projects" | "talks";
};

const commonWords = new Set([
	"the",
	"and",
	"for",
	"are",
	"from",
	"this",
	"that",
	"with",
]);

export function buildKeywordIndex(documents: SearchDocument[]) {
	// Only short, editorial fields tolerate typos. Fuzzy matching every
	// paragraph made even "knot" match almost the entire site.
	const metadata = new Fuse(documents, {
		keys: [
			{ name: "title", weight: 3 },
			{ name: "description", weight: 1 },
			{ name: "stack", weight: 1 },
			{ name: "category", weight: 1 },
		],
		threshold: 0.2,
		ignoreLocation: true,
		fieldNormWeight: 0.25,
	});
	const bodies = documents.map(
		(doc) =>
			` ${words(doc.content.replace(/<\/?[a-z][^>\n]*>|\]\([^\n)]*\)/gi, " "))} `,
	);
	/** Whole words only: "RL" must not match "world". */
	const mentions = (doc: SearchDocument, phrase: string, category = true) =>
		[
			doc.title,
			doc.description,
			category && doc.category,
			...(doc.stack ?? []),
		].some((value) => value && ` ${words(value)} `.includes(` ${phrase} `));

	return (query: string) => {
		const term = query.trim();
		const phrase = words(term);
		if (!phrase || commonWords.has(phrase)) return [];
		const matches = new Set<SearchDocument>();
		const names = wordings(term);
		for (const name of names) {
			// A category is a broad label. "Math & ML" answers a search for
			// ML, but shouldn't list all of its posts under machine learning.
			const typed = ` ${phrase} `.includes(` ${name} `);
			for (const { item } of metadata.search(name)) {
				if (mentions(item, name, typed)) matches.add(item);
			}
		}
		// Typos are forgiven in what the visitor typed, but not in an acronym:
		// AI must not match "braids", nor "deep RL" match "deep learning".
		const exact = phrase.length > 3 ? abbreviations(term) : [phrase];
		for (const { item } of metadata.search(term)) {
			if (exact.every((word) => mentions(item, word))) matches.add(item);
		}

		const needles = new Set([phrase, ...names].filter((s) => s.length >= 3));
		// A passing mention in a different project should rank below a
		// page that discusses the topic repeatedly.
		const counts = bodies.map((body, i) => ({
			doc: documents[i],
			count: [...needles].reduce(
				(sum, needle) => sum + body.split(` ${needle} `).length - 1,
				0,
			),
		}));
		for (const { doc, count } of counts.sort((a, b) => b.count - a.count)) {
			if (count) matches.add(doc);
		}
		return [...matches].map((doc) => ({
			...doc,
			href: `/${doc.kind}/${doc.slug}`,
		}));
	};
}
