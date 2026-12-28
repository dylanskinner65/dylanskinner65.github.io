import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test, { after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

// One server, so that Prose and ThemeProvider share a theme context.
const vite = await createServer({
	server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());
const { Prose } = await vite.ssrLoadModule("/src/registry/prose.tsx");
const { ThemeProvider } = await vite.ssrLoadModule(
	"/src/components/theme-provider.tsx",
);
const { sectionHref } = await vite.ssrLoadModule(
	"/src/features/latent/utils/title-match.ts",
);

const render = (content) =>
	renderToStaticMarkup(
		createElement(
			MemoryRouter,
			null,
			createElement(ThemeProvider, null, createElement(Prose, { content })),
		),
	);
const headings = (html) =>
	[...html.matchAll(/<h([1-6])(?: id="([^"]*)")?[^>]*>/g)].map((m) => [
		Number(m[1]),
		m[2],
	]);

const BY_HAND = /<(?:a|span|img)\b[^>]*\sid="([^"]+)"/g;

test("headings get ids from their words, their code and their TeX", () => {
	const html = render(
		[
			"## Markov's Theorem",
			"### **Tools** & [Data](/blog/ppo) in `my_code`",
			"### $L^1$ Regularization",
			"#### $\\textbf{do}$ Operator and $\\alpha_1$",
			"##### Not a section",
		].join("\n\n"),
	);
	assert.deepEqual(headings(html), [
		[2, "section-markovs-theorem"],
		[3, "section-tools-data-in-mycode"],
		[3, "section-l-1-regularization"],
		[4, "section-do-operator-and-alpha1"],
		[5, undefined],
	]);
	assert.match(html, /<h3 id="section-l-1-regularization"[^>]*>.*katex/);
});

test("repeated headings and ids written by hand never share an id", () => {
	const html = render(
		[
			'<a id="results"></a>',
			"### Results",
			"### Results",
			"### Results 2",
			"### Results",
			'<span id="section-data">Kept</span>',
			"### Data",
			'<h3 id="own">Own</h3>',
		].join("\n\n"),
	);
	assert.deepEqual(headings(html), [
		[3, "section-results"],
		[3, "section-results--2"],
		[3, "section-results-2"],
		[3, "section-results--3"],
		[3, undefined],
		[3, "own"],
	]);
	assert.match(html, /<a id="results"/);
	assert.equal(html.match(/id="section-data"/g).length, 1);
});

/**
 * Headings that the map would link to wrongly. It has to count as many sections
 * with a name as the article does. It counts too few when two in a row share a
 * name, or when one was too short to get its own place on the map.
 */
function miscounted(layout, doc, html) {
	const base = (id) => id.replace(/--\d+$/, "");
	const linked = new Set(
		layout.chunks.flatMap((c, i) =>
			c.doc === doc && c.heading ? [sectionHref(layout, i).split("#")[1]] : [],
		),
	);
	const ids = headings(html).flatMap(([, id]) => (id ? [id] : []));
	const count = (list, name) => list.filter((id) => base(id) === name).length;
	return [...new Set([...linked].map(base))].filter(
		(name) => count([...linked], name) !== count(ids, name),
	);
}

test("repeated headings the map can't tell apart are reported", () => {
	const layout = (...names) => ({
		docs: [{ href: "/blog/a" }],
		chunks: names.map((heading) => ({ doc: 0, heading })),
	});
	const html = (...names) =>
		render(names.map((name) => `### ${name}`).join("\n\n"));
	const twice = html("Example", "Data", "Example");
	assert.deepEqual(
		miscounted(layout("Example", "Example", "Data", "Example"), 0, twice),
		[],
	);
	assert.deepEqual(miscounted(layout("Example", "Data"), 0, twice), [
		"section-example",
	]);
	assert.deepEqual(
		miscounted(layout("Example", "Example"), 0, html("Example", "Example")),
		["section-example"],
	);
});

test("every section on the map has one heading to open, and ids by hand stay", () => {
	const layout = JSON.parse(readFileSync("public/latent/layout.json", "utf8"));
	const pages = new Map();
	for (const path of readdirSync("src/content", { recursive: true })) {
		if (!path.endsWith(".md")) continue;
		const source = readFileSync(resolve("src/content", path), "utf8");
		const [, matter, body] = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
		const [kind, file] = path.split(/[\\/]/);
		const slug = matter.match(/^slug:\s*["']?([^"'\s]+)/m)?.[1];
		const html = render(body);
		pages.set(`${kind}/${slug ?? file.replace(/\.md$/, "")}`, html);

		const count = (id) => html.split(` id="${id}"`).length - 1;
		for (const [, id] of headings(html))
			if (id) assert.equal(count(id), 1, `${path}: ${id}`);
		const prose = body.replace(/^\s*```[\s\S]*?^\s*```/gm, "");
		// Gradient Boosting's animation has never put its id on the page.
		for (const [, id] of prose.matchAll(BY_HAND))
			if (id !== "vector-field") assert.equal(count(id), 1, `${path}: ${id}`);
	}

	let sections = 0;
	layout.chunks.forEach((chunk, i) => {
		if (!chunk.heading) return;
		sections++;
		const id = sectionHref(layout, i).split("#")[1];
		const html = pages.get(layout.docs[chunk.doc].id);
		assert.ok(html, chunk.id);
		const found = headings(html).filter(([, own]) => own === id);
		assert.equal(found.length, 1, `${chunk.id} leads to #${id}`);
	});
	assert.ok(sections > 150);
	layout.docs.forEach(({ id }, doc) => {
		assert.deepEqual(
			miscounted(layout, doc, pages.get(id)),
			[],
			`${id} repeats a heading the map can't tell apart, so rename one`,
		);
	});
});
