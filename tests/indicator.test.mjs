import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import { MemoryRouter } from "react-router-dom";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import { runnerImport } from "vite";

const config = { resolve: { alias: { "@": resolve("src") } } };
const load = async (path) => (await runnerImport(path, config)).module;
const { Prose } = await load("./src/registry/prose.tsx");
const { MarkdownText } = await load("./src/registry/markdown-text.tsx");

const render = (component, content) =>
	renderToStaticMarkup(
		createElement(MemoryRouter, null, createElement(component, { content })),
	);
const count = (html, pattern) => html.match(pattern)?.length ?? 0;
const glyphs = (html) => count(html, /<svg class="math-indicator"/g);
const numerals = (html) => count(html, /<mi>𝟙<\/mi>/g);

test("\\indicator draws the numeral in every Markdown renderer, without warnings", (t) => {
	const warn = t.mock.method(console, "warn");
	for (const [component, content] of [
		[Prose, "Where $\\indicator$ is the indicator function."],
		[Prose, "$$\n\\indicator_{B_i}(x_m)\n$$"],
		[Prose, "$x_\\indicator$"],
		[Prose, "$x^\\indicator$"],
		[Prose, "$\\hat\\indicator$"],
		[Prose, "$\\small{\\indicator}$"],
		[MarkdownText, "$\\indicator_{(y_i=c)}$"],
	]) {
		const html = render(component, content);
		assert.equal(glyphs(html), 1, content);
		assert.equal(numerals(html), 1, content);
		assert.doesNotMatch(html, /mathcolor|color:|katex-error/, content);
	}
	assert.equal(warn.mock.callCount(), 0);
});

test("the numeral keeps KaTeX's subscript layout", () => {
	const heights = (tex) =>
		render(Prose, `$${tex}_{B_i}(x)$`).match(/(?:height|top):-?[\d.]+em/g);
	assert.ok(heights("\\indicator").length > 0);
	assert.deepEqual(heights("\\indicator"), heights("\\mathbb{I}"));
});

test("other notation renders exactly as KaTeX renders it", () => {
	const stock = ({ content }) =>
		createElement(
			Markdown,
			{
				remarkPlugins: [remarkMath],
				rehypePlugins: [rehypeKatex],
				components: { p: ({ children }) => children },
			},
			content,
		);
	for (const tex of [
		"\\mathbb{I}",
		"I = [a,b]",
		"I_{\\ell}",
		"n\\lambda I",
		"\\mathbb{D}_{\\ell} \\in \\mathbb{R}^+",
		"\\textcolor{red}{\\mathbb{I}}",
		"\\sqrt[3]{n} + \\widehat{\\pi}",
	]) {
		const content = `$${tex}$`;
		assert.equal(
			render(MarkdownText, content),
			`<span class="">${render(stock, content)}</span>`,
			tex,
		);
	}
});

test("articles write the indicator function as \\indicator", () => {
	let used = 0;
	for (const path of readdirSync("src/content", { recursive: true })) {
		if (!path.endsWith(".md")) continue;
		const source = readFileSync(resolve("src/content", path), "utf8");
		assert.doesNotMatch(source, /\\mathbb\s*\{?\s*[I1]\b/, path);
		const expected = count(source, /\\indicator(?![a-zA-Z])/g);
		if (!expected) continue;
		used++;
		const html = render(
			MarkdownText,
			source.replace(/^---\n[\s\S]*?\n---\n/, ""),
		);
		assert.equal(glyphs(html), expected, path);
		assert.equal(numerals(html), expected, path);
	}
	assert.ok(used > 0);
});
