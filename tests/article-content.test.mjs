import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import { MemoryRouter } from "react-router-dom";
import { visit } from "unist-util-visit";
import { runnerImport } from "vite";

const {
	module: { Prose },
} = await runnerImport("./src/registry/prose.tsx", {
	resolve: { alias: { "@": resolve("src") } },
});

test("articles leave styling to the renderer, including raw HTML figures", () => {
	const paths = readdirSync("src/content", { recursive: true }).filter((path) =>
		path.endsWith(".md"),
	);
	assert.ok(paths.length > 0);
	for (const path of paths) {
		const source = readFileSync(resolve("src/content", path), "utf8");
		// Inspect HTML nodes only. Code samples can still show CSS and class names.
		function checkHtml() {
			return (tree) => {
				visit(tree, "html", (node) => {
					assert.doesNotMatch(
						node.value,
						/<style\b|\s(?:style|class)\s*=/i,
						path,
					);
				});
			};
		}
		renderToStaticMarkup(
			createElement(Markdown, { remarkPlugins: [checkHtml] }, source),
		);
	}
});

test("a figure preserves the image anchor and renders its linked caption once", () => {
	const content =
		'<figure><img id="diagram" src="/graph.png" alt="Graph" /><figcaption>From <a href="https://example.com">source</a></figcaption></figure>';
	const html = renderToStaticMarkup(createElement(Prose, { content }));
	assert.equal(html.match(/<figcaption\b/g)?.length, 1);
	assert.match(html, /<img[^>]+id="diagram"/);
	assert.match(
		html,
		/<figcaption[^>]*>From <a[^>]*href="https:\/\/example.com"/,
	);
});

test("math in article captions reaches KaTeX", () => {
	// A blank line inside the HTML caption lets Markdown parse its math.
	const post = readFileSync("src/content/blog/braids.md", "utf8");
	const figure = post.match(
		/<figure>\s*<img [^>]*id="figure8"[\s\S]*?<\/figure>/,
	)?.[0];
	assert.ok(figure);
	const html = renderToStaticMarkup(createElement(Prose, { content: figure }));
	assert.equal(html.match(/class="katex"/g)?.length, 3);
	assert.doesNotMatch(html, /katex-error|\$/);
});

test("Gradient Descent mounts three experiments and keeps the original media and code on demand", () => {
	const content = readFileSync(
		"src/content/blog/gradient-descent.md",
		"utf8",
	).replace(/^---[\s\S]*?\n---\n/, "");
	const html = renderToStaticMarkup(
		createElement(MemoryRouter, {}, createElement(Prose, { content })),
	);
	assert.equal(
		html.match(/aria-label="Loading interactive figure"/g)?.length,
		3,
	);
	assert.equal(html.match(/<summary\b/g)?.length, 9);
	assert.doesNotMatch(
		html,
		/<img\b|<pre\b|:::disclosure|:::code-tabs|katex-error/,
	);
	assert.match(html, /Original mountain photograph/);
	assert.match(html, /Nesterov in Python/);
	assert.match(html, /I hope you enjoyed this blog post/);
});

test("KDE keeps three jump targets available while loading and preserves the original examples", () => {
	const content = readFileSync(
		"src/content/blog/kernel-density-estimation.md",
		"utf8",
	).replace(/^---[\s\S]*?\n---\n/, "");
	const html = renderToStaticMarkup(
		createElement(MemoryRouter, {}, createElement(Prose, { content })),
	);
	assert.deepEqual(
		[...html.matchAll(/<figure id="(figure-\d+)"/g)].map((m) => m[1]),
		["figure-1", "figure-2", "figure-3"],
	);
	assert.equal(html.match(/<summary\b/g)?.length, 13);
	assert.doesNotMatch(
		html,
		/<img\b|<pre\b|:::kde|:::disclosure|:::code-tabs|katex-error/,
	);
	assert.match(html, /Original popcorn photograph/);
	assert.match(html, /Original Gaussian kernel plots/);
	assert.match(html, /So we know that our optimal number of bins is 14!/);
	assert.match(html, /kde\.ipynb/);
});
