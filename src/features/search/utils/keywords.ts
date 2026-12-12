import Fuse from "fuse.js";
import type { ContentWithBody } from "@/lib/content";

export type SearchDocument = ContentWithBody & {
	kind: "blog" | "projects" | "talks";
};

function words(text: string) {
	return (
		text
			.toLowerCase()
			.match(/[\p{L}\p{N}]+/gu)
			?.join(" ") ?? ""
	);
}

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
	return (query: string) => {
		const term = query.trim();
		const phrase = words(term);
		if (!phrase || commonWords.has(phrase)) return [];
		const needle = ` ${phrase} `;
		// Acronyms such as AI and RL must not match "braids" or "kernel".
		const matches = new Set(
			metadata
				.search(term)
				.map((hit) => hit.item)
				.filter(
					(doc) =>
						phrase.length > 3 ||
						[
							doc.title,
							doc.description,
							doc.category,
							...(doc.stack ?? []),
						].some((value) => value && ` ${words(value)} `.includes(needle)),
				),
		);
		if (phrase.length >= 3) {
			// A passing mention in a different project should rank below a
			// page that discusses the topic repeatedly.
			const mentions = bodies.map((body, i) => ({
				doc: documents[i],
				count: body.split(needle).length - 1,
			}));
			for (const { doc, count } of mentions.sort((a, b) => b.count - a.count)) {
				if (count) matches.add(doc);
			}
		}
		return [...matches].map((doc) => ({
			...doc,
			href: `/${doc.kind}/${doc.slug}`,
		}));
	};
}
