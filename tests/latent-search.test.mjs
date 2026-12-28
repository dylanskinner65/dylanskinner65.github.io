import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { before, test } from "node:test";
import { runnerImport } from "vite";

const options = { resolve: { alias: { "@": resolve("src") } } };
const {
	module: { loadLayout, loadSearch },
} = await runnerImport("./src/features/latent/api/data.ts", options);
const {
	module: { titleMatcher },
} = await runnerImport("./src/features/latent/utils/title-match.ts", options);

let layout;
let engine;
let titles;
before(async (t) => {
	// Exercise the same lazy loader and quantized model as the browser.
	t.mock.method(
		globalThis,
		"fetch",
		async (path) =>
			new Response(readFileSync(new URL(`../public${path}`, import.meta.url))),
	);
	[layout, engine] = await Promise.all([loadLayout(), loadSearch()]);
	const match = titleMatcher(layout);
	titles = (...args) => match(...args).map((h) => layout.docs[h.doc].id);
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

test("titles match without the model, best first", () => {
	for (const [query, id] of [
		["regression", "blog/linear-regression"],
		["regr", "blog/linear-regression"],
		["PPO", "blog/ppo"],
		["knots", "projects/deep-knots-rl"],
		["what is an agent loop", "blog/agents-are-just-a-while-loop"],
		["gradient boosting", "blog/gradient-boosting"],
		["anova in R", "blog/one-factor-anova-r"],
	])
		assert.equal(titles(query)[0], id, query);
	assert.equal(new Set(titles("knots")).size, titles("knots").length);
});

test("a heading match names its section", () => {
	const [hit] = titleMatcher(layout)("ridge regression");
	assert.equal(layout.chunks[hit.chunk].heading, "Ridge Regression");
	assert.equal(layout.docs[hit.doc].id, "blog/linear-regression");
});

test("titles ignore filler, short fragments, TeX and the middle of words", () => {
	for (const query of ["", "  ", "the", "how do", "re", "textbf", "gression"])
		assert.deepEqual(titles(query), [], query);
	assert.deepEqual(titles("knots zzqxv"), []);
	assert.deepEqual(titles("how to make banana bread", true), []);
});

test("without the model, half the words are enough", () => {
	assert.deepEqual(titles("how does xgboost work"), []);
	assert.equal(titles("how does xgboost work", true)[0], "blog/xgboost");
});
