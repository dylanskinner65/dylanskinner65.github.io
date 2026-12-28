import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { runnerImport } from "vite";

const {
	module: { buildKeywordIndex },
} = await runnerImport("./src/features/search/utils/keywords.ts", {
	resolve: { alias: { "@": resolve("src") } },
});
const search = buildKeywordIndex([
	{
		kind: "blog",
		slug: "other",
		title: "Other notes",
		content:
			'This is not about knots. [Source](/knot_gpu.py) <img src="/knot.png">',
	},
	{
		kind: "talks",
		slug: "lecture",
		title: "Lecture",
		content: "A knot, diagrammed.\nSlice **genus**.",
	},
	{
		kind: "projects",
		slug: "knots",
		title: "Knot theory",
		stack: ["TypeScript"],
		content: "Knot diagrams.",
	},
]);
const urls = (query) => search(query).map((hit) => hit.href);

test("metadata outranks exact body matches, with one result per page", () => {
	assert.deepEqual(urls("knot"), ["/projects/knots", "/talks/lecture"]);
	assert.deepEqual(urls("slice genus"), ["/talks/lecture"]);
});
test("typos can match titles and tools but not prose, markup or URLs", () => {
	assert.deepEqual(urls("knot thery"), ["/projects/knots"]);
	assert.deepEqual(urls("TypeScipt"), ["/projects/knots"]);
	for (const query of [
		"",
		"   ",
		"zzqxv",
		"diagramed",
		"banana bread",
		"knot gpu",
	])
		assert.deepEqual(urls(query), [], query);
});

test("repeated mentions outrank passing references in the body", () => {
	const projects = buildKeywordIndex([
		{
			kind: "projects",
			slug: "nhl",
			title: "Hockey",
			content: "Unlike baseball, ...",
		},
		{
			kind: "projects",
			slug: "mlb",
			title: "MLB",
			content: "Baseball analytics. The nature of baseball.",
		},
	]);
	assert.equal(projects("baseball")[0].slug, "mlb");
});

test("short technical queries match whole metadata terms", () => {
	const docs = buildKeywordIndex([
		{
			kind: "blog",
			slug: "braids",
			title: "Braids",
			content: "the other title",
		},
		{
			kind: "blog",
			slug: "kernel",
			title: "Kernel density",
			description: "world",
			content: "the article",
		},
		{
			kind: "projects",
			slug: "agent",
			title: "AI and RL",
			content: "the example",
		},
	]);
	for (const term of ["ai", "RL"])
		assert.deepEqual(
			docs(term).map((doc) => doc.slug),
			["agent"],
		);
	assert.deepEqual(docs("the"), []);
});
