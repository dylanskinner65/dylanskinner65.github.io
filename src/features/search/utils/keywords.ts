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
		if (!term) return [];
		const matches = new Set(metadata.search(term).map((hit) => hit.item));
		const phrase = words(term);
		if (phrase.length >= 3) {
			const needle = ` ${phrase} `;
			bodies.forEach((body, i) => {
				if (body.includes(needle)) matches.add(documents[i]);
			});
		}
		return [...matches].map((doc) => ({
			...doc,
			href: `/${doc.kind}/${doc.slug}`,
		}));
	};
}
