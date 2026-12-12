import assert from "node:assert/strict";
import test from "node:test";
import { runnerImport } from "vite";

const {
	module: { buildKeywordIndex },
} = await runnerImport("./src/features/search/utils/keywords.ts");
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
