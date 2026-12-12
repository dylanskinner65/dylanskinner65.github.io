import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { before, test } from "node:test";
import { runnerImport } from "vite";

const {
	module: { loadLayout, loadSearch },
} = await runnerImport("./src/features/latent/api/data.ts", {
	resolve: { alias: { "@": resolve("src") } },
});

let layout;
let engine;
before(async (t) => {
	// Exercise the same lazy loader and quantized model as the browser.
	t.mock.method(
		globalThis,
		"fetch",
		async (path) =>
			new Response(readFileSync(new URL(`../public${path}`, import.meta.url))),
	);
	[layout, engine] = await Promise.all([loadLayout(), loadSearch()]);
});

test("all evaluation queries still reach the model", () => {
	const { queries } = JSON.parse(
		readFileSync(
			new URL("../scripts/latent/eval_queries.json", import.meta.url),
			"utf8",
		),
	);
	for (const query of queries)
		assert.ok(engine.search(query)?.docs.length, query);
});

test("short terms, topic labels and sports names return relevant documents", () => {
	for (const [query, id] of [
		["baseball", "projects/pitch-predictor"],
		["L1", "blog/feature-selection-l1-aic"],
		["LLMs", "blog/tools-as-ux-for-the-model"],
		["rl", "blog/mdp-bo"],
		["ML", "blog/linear-regression"],
		["knots", "blog/intro-to-knots"],
	]) {
		const result = engine.search(query, 1);
		assert.ok(result, query);
		assert.equal(layout.docs[result.docs[0].doc].id, id, query);
	}
});

test("a meaningful prefix still matches a longer heading", () => {
	assert.ok(engine.search("bayes"));
});

test("filler words and shared prefixes do not qualify unrelated queries", () => {
	for (const query of [
		"",
		"zzqxv",
		"tell me about zzqxv",
		"lorem ipsum",
		"knotszzqxv",
		"banana bread",
		"how to make banana bread",
		"what is a good banana bread recipe",
		"best way to make banana bread",
		"best recipe for banana bread",
	])
		assert.equal(engine.search(query), null, query);
});
