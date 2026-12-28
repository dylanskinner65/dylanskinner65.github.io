import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { createServer } from "vite";

// One server, so that the page, the theme and the content index are shared.
const vite = await createServer({
	server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());
const { findReadNext, readNextSteps } = await vite.ssrLoadModule(
	"/src/features/articles/read-next.ts",
);
const { getAllPosts } = await vite.ssrLoadModule("/src/lib/content.ts");
const { BlogPost } = await vite.ssrLoadModule("/src/app/routes/blog-post.tsx");

const posts = getAllPosts();
const slugs = new Set(posts.map((post) => post.slug));
const steps = Object.entries(readNextSteps);

/** The end of a post's page, before its text arrives. */
function footer(slug) {
	const router = createMemoryRouter(
		[{ path: "/blog/:slug", element: createElement(BlogPost) }],
		{ initialEntries: [`/blog/${slug}`] },
	);
	const html = renderToStaticMarkup(createElement(RouterProvider, { router }));
	return html.match(/<footer\b.*<\/footer>/s)[0];
}

/** The Markdown after a post's last heading. */
const lastSection = (slug) =>
	readFileSync(`src/content/blog/${slug}.md`, "utf8")
		.replace(/^(```+).*?^\1/gms, "")
		.split(/^#{1,6} /m)
		.pop();

test("the paths go from one idea to the one built on it", () => {
	assert.deepEqual(
		steps.map(([from, { slug }]) => [from, slug]),
		[
			["decision-trees", "random-forests"],
			["random-forests", "gradient-boosting"],
			["gradient-boosting", "xgboost"],
			["linear-regression", "feature-selection-l1-aic"],
			["feature-selection-l1-aic", "aic-bic"],
			["gradient-descent", "unconstrained-opt"],
			["unconstrained-opt", "convex-linear-opt-cvxpy"],
			["mdp-bo", "ppo"],
		],
	);
});

test("every step leads from one post to another, with a reason of its own", () => {
	const reasons = new Set();
	for (const [from, { slug, reason }] of steps) {
		assert.ok(slugs.has(from), `${from} is not a post`);
		assert.ok(slugs.has(slug), `${from} leads to ${slug}, which is not a post`);
		assert.notEqual(slug, from, `${from} leads to itself`);
		assert.ok(reason.trim(), `${from} gives no reason`);
		assert.ok(reason.length <= 180, `the reason after ${from} is too long`);
		assert.ok(!reasons.has(reason), `${from} repeats another reason`);
		reasons.add(reason);
		const next = posts.find((post) => post.slug === slug);
		assert.notEqual(reason, next.description);
	}
});

test("no path loops back to a post already read", () => {
	for (const [from] of steps) {
		const read = new Set();
		for (let at = from; at; at = readNextSteps[at]?.slug) {
			assert.ok(!read.has(at), `the path from ${from} returns to ${at}`);
			read.add(at);
		}
	}
});

test("Read next doesn't repeat a link in a post's last section", () => {
	for (const [from, { slug }] of steps) {
		assert.doesNotMatch(
			lastSection(from),
			new RegExp(`/blog/${slug}(?![\\w-])`),
			`${from} already ends with a link to ${slug}`,
		);
	}
});

test("a missing post, a self link and an unlisted post give no next step", () => {
	const broken = {
		"decision-trees": { slug: "not-a-post", reason: "Missing." },
		ppo: { slug: "ppo", reason: "Itself." },
	};
	assert.equal(findReadNext("decision-trees", posts, broken), undefined);
	assert.equal(findReadNext("ppo", posts, broken), undefined);
	assert.equal(findReadNext("xgboost", posts), undefined);
	assert.equal(findReadNext("constructor", posts), undefined);
});

test("a post ends with its next step, then the way back", () => {
	for (const [from, { slug, reason }] of steps) {
		const html = footer(from);
		const links = [...html.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map(
			(m) => m[1],
		);
		assert.equal(links.length, 2, from);
		assert.equal(links[0], `/blog/${slug}`);
		assert.match(links[1], /^\/blog(\?page=\d+)?$/);
		const heading = html.match(/<nav aria-labelledby="([^"]+)"/)[1];
		assert.ok(html.includes(`<h2 id="${heading}"`));
		assert.match(html, />Read next<\/h2>/);
		assert.equal(html.match(/<h3\b/g)?.length, 1);
		assert.ok(html.includes(reason), `${from} doesn't show its reason`);
		assert.ok(html.includes(`/media/blog/${slug}/illustration.svg#art`));
	}
});

test("a post without a next step keeps only the way back", () => {
	for (const post of posts.filter(({ slug }) => !readNextSteps[slug])) {
		const html = footer(post.slug);
		assert.doesNotMatch(html, /Read next|<nav\b/, post.slug);
		assert.equal(html.match(/<a\b/g)?.length, 1, post.slug);
		assert.match(html, /Back to Blog/);
	}
});
