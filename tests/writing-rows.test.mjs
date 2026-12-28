import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

// One server, so that the pages share the content index.
const vite = await createServer({
	server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());
const load = (path) => vite.ssrLoadModule(`/src/${path}`);
const { blogPages, getAllPosts } = await load("lib/content.ts");
const { fmtDate } = await load("lib/format.ts");
const { MarkdownText } = await load("registry/markdown-text.tsx");
const { RowList } = await load("registry/row-list.tsx");
const { Blog } = await load("app/routes/blog.tsx");
const { Writing } = await load("app/routes/home/writing.tsx");

const html = (element, at = "/") =>
	renderToStaticMarkup(h(MemoryRouter, { initialEntries: [at] }, element));
const rowsOf = (markup) => markup.match(/<li\b.*?<\/li>/gs) ?? [];
const text = (content) => renderToStaticMarkup(h(MarkdownText, { content }));
const topicName = ({ label }) =>
	renderToStaticMarkup(label[0].toUpperCase() + label.slice(1));

test("every post on the blog list names its topic above its title", () => {
	for (let page = 1; page <= blogPages.pages; page++) {
		const rows = rowsOf(html(h(Blog), `/blog?page=${page}`));
		const posts = blogPages.items(page);
		assert.equal(rows.length, posts.length);
		posts.forEach((post, i) => {
			const row = rows[i];
			assert.ok(row.includes(`href="/blog/${post.slug}"`), post.slug);
			assert.ok(row.includes(`id="${post.slug}"`), post.slug);
			assert.ok(row.includes(text(post.title)), post.slug);
			assert.ok(row.includes(text(post.description)), post.slug);
			assert.ok(row.includes(`>${fmtDate(post.date)}</time>`), post.slug);
			assert.equal(row.includes("illustration.svg"), !!post.illustrated);
			const dot = `background:var(--chart-${post.topic?.index + 1})`;
			assert.equal(row.includes(dot), !!post.topic, post.slug);
			if (!post.topic) return;
			const name = row.indexOf(`>${topicName(post.topic)}</span>`);
			assert.ok(name >= 0 && name < row.indexOf("<h2"), post.slug);
		});
	}
});

test("a row without a topic leaves no gap for one", () => {
	const entry = {
		key: "a",
		to: "/a",
		title: "A",
		description: "B",
		date: "C",
	};
	const row = (topic) => html(h(RowList, { entries: [{ ...entry, topic }] }));
	assert.match(row(undefined), /<a\b[^>]*><div\b[^>]*><h2\b/);
	assert.match(row("D"), /<a\b[^>]*><div\b[^>]*><div\b[^>]*>D<\/div><h2\b/);
});

test("recently published posts show the year", () => {
	const markup = html(h(Writing, { onLight() {} }));
	const rows = rowsOf(markup.slice(markup.indexOf("Recently published")));
	assert.equal(rows.length, 4);
	for (const row of rows) {
		const slug = row.match(/href="\/blog\/([^"]+)"/)[1];
		const { date } = getAllPosts().find((post) => post.slug === slug);
		const [, machine, shown] = row.match(
			/<time dateTime="([^"]+)"[^>]*>([^<]+)<\/time>/i,
		);
		assert.equal(machine, date);
		assert.equal(shown, fmtDate(date));
		assert.ok(shown.endsWith(date.slice(0, 4)));
	}
});
