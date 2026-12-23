import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import { MemoryRouter } from "react-router-dom";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import { createServer } from "vite";

// One server for all three, so Prose and ThemeProvider share a theme context.
const vite = await createServer({
	server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());
const { Prose } = await vite.ssrLoadModule("/src/registry/prose.tsx");
const { MarkdownText } = await vite.ssrLoadModule(
	"/src/registry/markdown-text.tsx",
);
const { ThemeProvider } = await vite.ssrLoadModule(
	"/src/components/theme-provider.tsx",
);

const render = (component, content) =>
	renderToStaticMarkup(
		createElement(
			MemoryRouter,
			null,
			createElement(ThemeProvider, null, createElement(component, { content })),
		),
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

test("the numeral takes an outer colour", () => {
	for (const tex of [
		"\\textcolor{red}{\\indicator}",
		"\\color{red}\\indicator",
	]) {
		const html = render(Prose, `$${tex}$`);
		// The numeral's own span sets no colour, so it inherits red.
		assert.match(
			html,
			/<span class="mord" style="color:red"><span class="mord"><svg class="math-indicator"/,
			tex,
		);
		assert.match(html, /<mstyle mathcolor="red"><mi>𝟙<\/mi><\/mstyle>/, tex);
	}
	assert.match(
		readFileSync("src/index.css", "utf8"),
		/\.math-indicator path \{\s*stroke: currentColor;/,
	);
});

test("commands that restyle the numeral still leave clean MathML", () => {
	for (const [tex, tag] of [
		["\\boldsymbol{\\indicator}", "mi"],
		["\\bm{\\indicator}", "mi"],
		["\\mathord{\\indicator}", "mi"],
		["\\mathrel{\\indicator}", "mo"],
	]) {
		const html = render(Prose, `$${tex}$`);
		assert.equal(glyphs(html), 1, tex);
		assert.ok(html.includes(`<mrow><${tag}>𝟙</${tag}></mrow>`), tex);
		assert.doesNotMatch(html, /mathcolor|double-struck/, tex);
	}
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
		"\\boldsymbol{\\mathbb{I}}",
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

test("the posts that use an indicator function draw every one", () => {
	for (const [slug, expected] of [
		["decision-trees", 2],
		["kernel-density-estimation", 6],
		["xgboost", 1],
	]) {
		const source = readFileSync(`src/content/blog/${slug}.md`, "utf8");
		const html = render(Prose, source.replace(/^---\n[\s\S]*?\n---\n/, ""));
		assert.equal(glyphs(html), expected, slug);
		assert.equal(numerals(html), expected, slug);
	}
});
