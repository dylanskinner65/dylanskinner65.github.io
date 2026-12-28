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
	assert.deepEqual(
		[...html.matchAll(/<figure id="(figure-\d+)"/g)].map((m) => m[1]),
		["figure-1", "figure-2", "figure-3"],
	);
	assert.equal(html.match(/Loading interactive figure/g)?.length, 3);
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

test("Decision Trees draws each diagram beside its paragraph and keeps the original data", () => {
	const content = readFileSync(
		"src/content/blog/decision-trees.md",
		"utf8",
	).replace(/^---[\s\S]*?\n---\n/, "");
	const html = renderToStaticMarkup(
		createElement(MemoryRouter, {}, createElement(Prose, { content })),
	);
	assert.deepEqual(
		[...html.matchAll(/<figure id="(figure-\d+)"/g)].map((m) => m[1]),
		["figure-1", "figure-2", "figure-3"],
	);
	assert.equal(html.match(/Loading interactive figure/g)?.length, 16);
	assert.equal(html.match(/<summary\b/g)?.length, 12);
	// The first two tables and the new patient stay open. So does the sklearn tree.
	assert.equal(html.match(/<table\b/g)?.length, 3);
	assert.equal(html.match(/<img\b/g)?.length, 1);
	assert.match(html, /<img src="[^"]*\/decision-tree-image\.png"/);
	assert.doesNotMatch(
		html,
		/<pre\b|:::tree|:::disclosure|:::code-tabs|katex-error/,
	);
	const after = (view) =>
		content.split(`:::tree{view="${view}"}`)[0].trim().split("\n").pop();
	assert.match(after("patient-1"), /^Looking patient 1,/);
	assert.match(after("patient-2"), /^Looking at patient 2,/);
	assert.match(after("patient-3"), /^Now, moving on to patient 3,/);
	assert.match(after("sort"), /^Continuing this process/);
	assert.match(after("final"), /our final decision tree is$/);
	assert.match(after("trace"), /^We can run this individual/);
	assert.match(html, /decision-trees\.ipynb/);
});

test("Random Forests places five lazy figures among the original examples", () => {
	const article = readFileSync("src/content/blog/random-forests.md", "utf8");
	assert.doesNotMatch(article, /mnist|forest-image\.webp/i);
	assert.equal(article.match(/^```python$/gm)?.length, 6);
	// The Python tabs use the browser's theme. Check the surrounding article
	// and its hash targets before any of the figure code arrives.
	const content = article
		.replace(/^---[\s\S]*?\n---\n/, "")
		.replace(/:::code-tabs[^\n]*\n[\s\S]*?\n:::/g, "");
	const html = renderToStaticMarkup(
		createElement(MemoryRouter, {}, createElement(Prose, { content })),
	);
	assert.deepEqual(
		[...html.matchAll(/<figure id="(figure-\d+)"/g)].map((m) => m[1]),
		["figure-1", "figure-2", "figure-3", "figure-4", "figure-5"],
	);
	assert.equal(html.match(/Loading interactive figure/g)?.length, 6);
	assert.doesNotMatch(html, /:::forest|katex-error/);
	assert.match(html, /load_digits/);
	assert.match(html, /sample-digits\.png/);
	assert.match(html, /confusion-matrix\.png/);
	assert.match(html, /random-forests\.ipynb/);
});

test("boosting article keeps the derivation, GIF, notebook and five figure targets", () => {
	const article = readFileSync("src/content/blog/gradient-boosting.md", "utf8");
	assert.equal(article.match(/^```python$/gm)?.length, 8);
	assert.doesNotMatch(article, /88 minutes|10\.9 seconds|100 trees for both/);
	assert.match(
		article,
		/10 minutes and 36 seconds per fit.*1\.36 seconds per fit/,
	);
	const content = article
		.replace(/^---[\s\S]*?\n---\n/, "")
		.replace(/:::code-tabs[^\n]*\n[\s\S]*?\n:::/g, "");
	const html = renderToStaticMarkup(
		createElement(MemoryRouter, {}, createElement(Prose, { content })),
	);
	assert.deepEqual(
		[...html.matchAll(/<figure id="(figure-\d+)"/g)].map((m) => m[1]),
		["figure-1", "figure-2", "figure-3", "figure-4", "figure-5"],
	);
	assert.equal(html.match(/Loading interactive figure/g)?.length, 6);
	assert.doesNotMatch(html, /:::boosting|katex-error/);
	assert.match(html, /agif13\.gif/);
	assert.match(html, /few-faces\.png/);
	assert.match(html, /gradient-boosting\.ipynb/);
});

test("XGBoost keeps the original derivation and notebook with five interactive figures", () => {
	const article = readFileSync("src/content/blog/xgboost.md", "utf8");
	assert.equal(article.match(/^```python$/gm)?.length, 5);
	const content = article
		.replace(/^---[\s\S]*?\n---\n/, "")
		.replace(/:::code-tabs[^\n]*\n[\s\S]*?\n:::/g, "");
	const html = renderToStaticMarkup(
		createElement(MemoryRouter, {}, createElement(Prose, { content })),
	);
	assert.deepEqual(
		[...html.matchAll(/<figure id="(figure-\d+)"/g)].map((m) => m[1]),
		["figure-1", "figure-2", "figure-3", "figure-4", "figure-5"],
	);
	assert.equal(html.match(/Loading interactive figure/g)?.length, 6);
	assert.equal(
		html.match(/class="sideways-scroll [^"]*katex-display"/g)?.length,
		25,
	);
	assert.match(html, /math-indicator/);
	assert.match(html, /xgboost\.ipynb/);
	assert.doesNotMatch(html, /:::xgboost|katex-error/);
});

test("Linear Regression keeps its derivation, code and notebook with five interactive figures", () => {
	const article = readFileSync("src/content/blog/linear-regression.md", "utf8");
	assert.equal(article.match(/^```python$/gm)?.length, 3);
	assert.equal(
		article.match(/^:::code-tabs\{docstring="fold"\}$/gm)?.length,
		2,
	);
	const content = article
		.replace(/^---[\s\S]*?\n---\n/, "")
		.replace(/:::code-tabs[^\n]*\n[\s\S]*?\n:::/g, "");
	const html = renderToStaticMarkup(
		createElement(MemoryRouter, {}, createElement(Prose, { content })),
	);
	assert.deepEqual(
		[...html.matchAll(/<figure id="(figure-\d+)"/g)].map((m) => m[1]),
		["figure-1", "figure-2", "figure-3", "figure-4", "figure-5"],
	);
	assert.equal(html.match(/Loading interactive figure/g)?.length, 6);
	assert.equal(
		html.match(/class="sideways-scroll [^"]*katex-display"/g)?.length,
		13,
	);
	assert.doesNotMatch(html, /:::linear|katex-error/);
	assert.match(html, /linear-regression\.ipynb/);
	// Each figure follows the sentence that introduces it.
	const before = (view) =>
		content.split(`:::linear{view="${view}"}`)[0].trim().split("\n").pop();
	assert.match(before("fit"), /^This code produces the following graph$/);
	assert.match(before("residuals"), /how well our OLS line fits the data\.$/);
	assert.match(before("solvers"), /how well our SVD line fits the data\.$/);
	assert.match(before("geometry"), /^A potential downside of lasso regression/);
	assert.match(before("paths"), /minimizing lasso regression\.$/);
});

test("Prime Spiral keeps its writing around one interactive figure", () => {
	const content = readFileSync("src/content/blog/prime-spiral.md", "utf8");
	const [before, after, ...rest] = content.split(
		/:::spiral\{view="primes"\}\n:::\n/,
	);
	assert.deepEqual(rest, []);
	assert.match(before, /I got something that looked like this:\n\n$/);
	assert.match(after, /^\nPretty neat! Try zooming in to the middle/);
	const html = renderToStaticMarkup(
		createElement(
			MemoryRouter,
			{},
			createElement(Prose, {
				content: content.replace(/^---[\s\S]*?\n---\n/, ""),
			}),
		),
	);
	assert.match(html, /<figure id="figure-1"/);
	assert.equal(html.match(/Loading interactive figure/g)?.length, 1);
	assert.doesNotMatch(html, /<iframe|:::spiral|katex-error/);
});

test("a folded docstring stays in the page and in the copied code", async () => {
	const { module } = await runnerImport("./src/registry/docstring.tsx", {
		resolve: { alias: { "@": resolve("src") } },
	});
	const article = readFileSync("src/content/blog/linear-regression.md", "utf8");
	const blocks = [...article.matchAll(/```python\n(def [\s\S]*?)\n```/g)];
	assert.equal(blocks.length, 2);
	for (const [, code] of blocks) {
		const { first, last } = module.docstringLines(code);
		const lines = code.split("\n");
		assert.equal(first, 1);
		assert.equal(lines[last].trim(), '"""');
		assert.match(lines[last + 1], /# Add a column of ones/);
		const html = renderToStaticMarkup(
			createElement(module.FoldedDocstring, {
				rows: lines.map((value) => ({
					type: "element",
					tagName: "span",
					properties: { className: [] },
					children: [{ type: "text", value }],
				})),
				stylesheet: {},
				useInlineStyles: true,
				first,
				last,
			}),
		);
		assert.match(html, /aria-expanded="false" aria-controls="([^"]+)"/);
		assert.match(html, /<span id="[^"]+" hidden="">.*Perform Ordinary Least/);
		assert.match(html, /return/);
	}
	assert.deepEqual(
		module.docstringLines('def f():\n    """One line."""\n    pass'),
		{
			first: 1,
			last: 1,
		},
	);
	assert.equal(module.docstringLines("x = 1"), null);
});
