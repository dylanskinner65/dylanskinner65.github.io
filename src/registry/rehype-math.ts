import rehypeKatex from "rehype-katex";
import { SKIP, visit } from "unist-util-visit";

type Transform = ReturnType<typeof rehypeKatex>;
type Tree = Parameters<Transform>[0];
type VFile = Parameters<Transform>[1];

// KaTeX has no double-struck 1. `\indicator` is laid out as \mathbb{I}, which
// is about the same height, and tagged with a colour name that means nothing in
// CSS. The tag survives KaTeX's safe mode (`\htmlClass` would need `trust`), so
// only `\indicator` is swapped and an ordinary \mathbb{I} is left alone. The
// outer braces let it be a bare subscript or superscript: x_\indicator.
const TAG = "indicator";
const MACRO = `{\\textcolor{${TAG}}{\\mathbb{I}}}`;

/** The numeral, standing on the baseline. index.css sizes and strokes it. */
const glyph = () => ({
	type: "element" as const,
	tagName: "svg",
	properties: { className: ["math-indicator"], viewBox: "0 0 114 144" },
	children: [
		{
			type: "element" as const,
			tagName: "path",
			properties: { d: "M11 36 71 5V139M42 21V139M11 139H103" },
			children: [],
		},
	],
});

/**
 * KaTeX plus the house notation in DESIGN.md. Every Markdown renderer uses
 * this in place of rehype-katex so a macro works wherever maths does.
 */
export function rehypeMath() {
	const renderKatex = rehypeKatex({ macros: { "\\indicator": MACRO } });

	return (tree: Tree, file: VFile) => {
		renderKatex(tree, file);
		visit(tree, "element", (node, index, parent) => {
			if (!parent || index === undefined) return;
			const { className, mathcolor, style } = node.properties;

			// What screen readers get: a real 𝟙 in the MathML. KaTeX puts the tag
			// on an mstyle, or on the mi or mo that \boldsymbol or \mathrel makes.
			if (mathcolor === TAG) {
				parent.children[index] = {
					type: "element",
					tagName: node.tagName === "mo" ? "mo" : "mi",
					properties: {},
					children: [{ type: "text", value: "𝟙" }],
				};
				return SKIP;
			}

			// What is drawn: KaTeX's HTML, already hidden from screen readers.
			if (
				Array.isArray(className) &&
				className.includes("mathbb") &&
				style === `color:${TAG};`
			) {
				node.properties = {
					className: className.filter((name) => name !== "mathbb"),
				};
				node.children = [glyph()];
				return SKIP;
			}
		});
	};
}

/** Renames each display equation, so that Prose can render it as a component. */
export function rehypeDisplayMath() {
	return (tree: Tree) => {
		visit(tree, "element", (node) => {
			const { className } = node.properties;
			if (Array.isArray(className) && className.includes("katex-display")) {
				node.tagName = "math-display";
				return SKIP;
			}
		});
	};
}
