import type rehypeRaw from "rehype-raw";
import { visit } from "unist-util-visit";
import { headingId } from "@/lib/heading-id";

type Tree = Parameters<ReturnType<typeof rehypeRaw>>[0];

/**
 * Gives each heading down to level 4 an id, so a link can open its section.
 * Those are the levels the writing map treats as sections. An id written in
 * the article always wins. Run it after rehypeRaw, which finds those, and
 * before rehypeMath, which replaces the TeX in a heading.
 */
export function rehypeHeadingIds() {
	return (tree: Tree) => {
		const written = new Set<unknown>();
		visit(tree, "element", (node) => {
			if (node.properties.id) written.add(node.properties.id);
		});
		const seen = new Map<string, number>();
		visit(tree, "element", (node) => {
			if (!/^h[1-4]$/.test(node.tagName)) return;
			let text = "";
			visit(node, "text", ({ value }) => {
				text += value;
			});
			const first = headingId(text);
			const nth = (seen.get(first) ?? 0) + 1;
			seen.set(first, nth);
			const id = headingId(text, nth);
			if (!node.properties.id && !written.has(id)) node.properties.id = id;
		});
	};
}
