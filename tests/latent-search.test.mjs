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
	module: { mergeResults, titleMatcher },
} = await runnerImport("./src/features/latent/utils/title-match.ts", options);
const {
	module: { words },
} = await runnerImport("./src/lib/search-terms.ts", options);

let layout;
let engine;
let match;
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
	match = titleMatcher(layout);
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
	const [hit] = match("ridge regression");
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

// What the map lists for a query while the model loads, once it has, and if it
// can't. Enter opens the first.
const ids = (hits) => hits.map((h) => layout.docs[h.doc].id);
const loading = (query) => ids(mergeResults(match(query)));
const ready = (query) =>
	ids(mergeResults(match(query), engine.search(query)?.docs));
const failed = (query) => ids(mergeResults(match(query, true), [], true));

test("a short name lists the same posts as its full name, in every state", () => {
	for (const [name, first, ...others] of [
		["reinforcement learning", "blog/mdp-bo", "RL", " rl ", "deep RL", "DRL"],
		["proximal policy optimization", "blog/ppo", "PPO", "clipped objective"],
		["Markov decision process", "blog/mdp-bo", "MDP", "MDPs"],
		["kernel density estimation", "blog/kernel-density-estimation", "KDE"],
		["machine learning", "blog/gradient-boosting", "ML"],
		["L1 regularization", "blog/feature-selection-l1-aic", "L1", "L^1"],
	])
		for (const query of [name, ...others])
			for (const [state, list] of Object.entries({ loading, ready, failed })) {
				assert.equal(list(query)[0], first, `${query}, ${state}`);
				if (state === "ready") continue;
				// A narrower term, such as "deep RL", can stop at the full name.
				const full = list(name);
				assert.deepEqual(
					list(query),
					full.slice(0, list(query).length),
					`${query}, ${state}`,
				);
			}
});

test("the model or its failure only adds below the titles on the screen", () => {
	const { queries } = JSON.parse(
		readFileSync(
			new URL("../scripts/latent/eval_queries.json", import.meta.url),
			"utf8",
		),
	);
	let shown = 0;
	for (const query of [
		...queries,
		...["RL", "reinforcement learning", "PPO", "ML", "L1", "MDP", "KDE"],
		...["regression", "knots", "agents", "optimization", "introduction"],
	]) {
		const before = loading(query);
		if (before.length) shown++;
		for (const after of [ready(query), failed(query)]) {
			assert.deepEqual(after.slice(0, before.length), before, query);
			assert.equal(new Set(after).size, after.length, query);
			assert.ok(after.length <= 6, query);
		}
		assert.equal(ready(query).length, 6, query);
	}
	assert.ok(shown > 12, `${shown} queries matched a title`);
});

test("without a title match, the model's order is the list", () => {
	const query = "bellman equation value function";
	assert.deepEqual(loading(query), []);
	assert.deepEqual(ready(query), ids(engine.search(query).docs));
});

test("short names match no unrelated posts, even without the model", () => {
	for (const list of [loading, failed]) {
		for (const query of ["rlx", "ppox", "zzqxv", "banana bread"])
			assert.deepEqual(list(query), [], query);
		for (const query of ["RL", "reinforcement learning"])
			for (const id of [
				"blog/gradient-boosting",
				"blog/kernel-density-estimation",
			])
				assert.ok(!list(query).includes(id), `${query}, ${id}`);
		assert.deepEqual(list("PPO"), ["blog/ppo"]);
		assert.deepEqual(list("clipped objective"), ["blog/ppo"]);
		assert.ok(!list("KDE").includes("blog/mdp-bo"));
	}
	for (const query of ["rlx", "ppox", "zzqxv", "banana bread"])
		assert.deepEqual(ready(query), [], query);
});

test("a title typed in full comes first, before other wordings of it", () => {
	for (const [query, id] of [
		["Deep Knots RL", "projects/deep-knots-rl"],
		["  deep knots rl ", "projects/deep-knots-rl"],
		...layout.docs.map((d) => [d.title, d.id]),
	])
		for (const [state, list] of Object.entries({ loading, ready, failed })) {
			const found = list(query);
			assert.equal(found[0], id, `${query}, ${state}`);
			assert.equal(new Set(found).size, found.length, `${query}, ${state}`);
		}
	// The post that says it in other words is still there, below.
	assert.ok(
		loading("Deep Knots RL").includes(
			"talks/using-deep-rl-to-generate-slice-surfaces",
		),
	);
	// Part of a title is not the title, so both names still agree.
	assert.deepEqual(loading("RL"), loading("reinforcement learning"));
	assert.equal(loading("RL")[0], "blog/mdp-bo");
});

test("a match opens the section it names, in every state", () => {
	for (const [query, section] of [
		["Bellman Equation", "blog/mdp-bo#the-bellman-equation-0"],
		["Markov's Theorem", "blog/braids#markov-s-theorem"],
		["Alexander's Theorem", "blog/braids#alexander-s-theorem"],
		["regression", "blog/linear-regression#what-is-regression-0"],
		["RL", "blog/mdp-bo#what-is-reinforcement-learning"],
		["reinforcement learning", "blog/mdp-bo#what-is-reinforcement-learning"],
		["MDP", "blog/mdp-bo#the-markov-decision-process"],
		["Markov decision process", "blog/mdp-bo#the-markov-decision-process"],
		// Another wording finds these posts first, but the heading was typed.
		[
			"Kernel Density Estimators",
			"blog/kernel-density-estimation#kernel-density-estimators-0",
		],
		["What is PPO?", "blog/ppo#what-is-ppo"],
		// Whole titles, and titles no heading repeats, open at the start.
		["Linear Regression", "blog/linear-regression#introduction"],
		["Deep Knots RL", "projects/deep-knots-rl#intro"],
		["kernel density estimation", "blog/kernel-density-estimation#intro"],
		["KDE", "blog/kernel-density-estimation#intro"],
	])
		for (const hits of [
			mergeResults(match(query)),
			mergeResults(match(query), engine.search(query)?.docs),
			mergeResults(match(query, true), [], true),
		])
			assert.equal(layout.chunks[hits[0].chunk].id, section, query);
});

test("a heading typed in full opens the first section with that heading", () => {
	const plain = (text) => words((text ?? "").replace(/\\[a-z]+/gi, " "));
	const headings = new Set(layout.chunks.map((c) => plain(c.heading)));
	headings.delete("");
	for (const query of headings) {
		// Every post with the heading, unless it is that post's own title.
		const sections = new Map();
		layout.chunks.forEach((c, i) => {
			if (
				plain(c.heading) === query &&
				plain(layout.docs[c.doc].title) !== query &&
				!sections.has(c.doc)
			)
				sections.set(c.doc, i);
		});
		const all = new Map(match(query).map((h) => [h.doc, h.chunk]));
		for (const [doc, chunk] of sections)
			assert.equal(all.get(doc), chunk, `${query}, ${layout.docs[doc].id}`);

		// The title matches on the screen keep their sections in every state.
		const before = mergeResults(match(query));
		for (const after of [
			mergeResults(match(query), engine.search(query)?.docs),
			mergeResults(match(query, true), [], true),
		])
			assert.deepEqual(after.slice(0, before.length), before, query);
	}
});
