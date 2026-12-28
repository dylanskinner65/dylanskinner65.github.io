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
	module: { hrefFor, mergeResults, sectionHref, titleMatcher },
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

// Every list a query can show: while the model loads, with it and without it.
const lists = (query) => ({
	loading: mergeResults(match(query)),
	ready: mergeResults(match(query), engine.search(query)?.docs),
	failed: mergeResults(match(query, true), [], true),
});
const plain = (text) => words((text ?? "").replace(/\\[a-z]+/gi, " "));

test("a heading typed in full comes first, after posts with that title", () => {
	const headings = new Set(layout.chunks.map((c) => plain(c.heading)));
	headings.delete("");
	assert.ok(headings.size > 100);
	for (const query of headings) {
		const titled = layout.docs.flatMap((d, i) =>
			plain(d.title) === query ? [i] : [],
		);
		// The first section with the heading in each of the other posts.
		const sections = new Map();
		layout.chunks.forEach((c, i) => {
			if (
				plain(c.heading) === query &&
				!titled.includes(c.doc) &&
				!sections.has(c.doc)
			)
				sections.set(c.doc, i);
		});
		const expected = [
			...titled.map((doc) => ({
				doc,
				chunk: layout.chunks.findIndex((c) => c.doc === doc),
				section: false,
			})),
			...[...sections].map(([doc, chunk]) => ({ doc, chunk, section: true })),
		];
		assert.deepEqual(match(query).slice(0, expected.length), expected, query);

		const { loading, ready, failed } = lists(query);
		for (const list of [loading, ready, failed]) {
			assert.deepEqual(list[0], expected[0], query);
			// What is on the screen keeps its place and its section.
			assert.deepEqual(list.slice(0, loading.length), loading, query);
		}
	}
});

test("a heading made of common words beats a title that shares one", () => {
	for (const [query, section] of [
		["The Process", "blog/prime-spiral#the-process"],
		["the process", "blog/prime-spiral#the-process"],
		// Nothing but filler, so only the whole heading can match.
		["What it covers", "talks/building-effective-agents#what-it-covers"],
	])
		for (const [state, [first]] of Object.entries(lists(query)))
			assert.equal(
				layout.chunks[first.chunk].id,
				section,
				`${query}, ${state}`,
			);
	// Without its filler word it is a search like any other.
	assert.equal(titles("process")[0], "blog/mdp-bo");
});

test("a title comes before the same words as another post's heading", () => {
	const small = {
		docs: [
			{ title: "Trees", href: "/blog/trees" },
			{ title: "The Process", href: "/blog/process" },
			{ title: "Process of Markov", href: "/blog/markov" },
		],
		chunks: [
			{ doc: 0, heading: null },
			{ doc: 0, heading: "The Process" },
			{ doc: 0, heading: "Results" },
			{ doc: 0, heading: "The Process" },
			{ doc: 0, heading: "The Process" },
			{ doc: 1, heading: "Introduction" },
			{ doc: 1, heading: "The Process" },
			{ doc: 2, heading: null },
		],
	};
	const found = titleMatcher(small)("the process");
	assert.deepEqual(found, [
		{ doc: 1, chunk: 5, section: false },
		{ doc: 0, chunk: 1, section: true },
		{ doc: 2, chunk: 7, section: false },
	]);
	assert.deepEqual(
		found.map((hit) => hrefFor(small, hit)),
		["/blog/process", "/blog/trees#section-the-process", "/blog/markov"],
	);
	// A section cut into two pieces has one heading. A repeat has its own.
	assert.equal(sectionHref(small, 3), "/blog/trees#section-the-process--2");
	assert.equal(sectionHref(small, 4), "/blog/trees#section-the-process--2");
});

test("a result opens its section only when the search found one", () => {
	for (const [query, href] of [
		["The Process", "/blog/prime-spiral#section-the-process"],
		["Bellman Equation", "/blog/mdp-bo#section-the-bellman-equation"],
		["Markov's Theorem", "/blog/braids#section-markovs-theorem"],
		["regression", "/blog/linear-regression#section-what-is-regression"],
		["RL", "/blog/mdp-bo#section-what-is-reinforcement-learning"],
		// The title has one word and the heading the other.
		["xgboost python", "/blog/xgboost#section-python-example"],
		// Only the post was found, so nothing promises a section.
		["Linear Regression", "/blog/linear-regression"],
		["Deep Knots RL", "/projects/deep-knots-rl"],
		["KDE", "/blog/kernel-density-estimation"],
	])
		for (const [state, [first]] of Object.entries(lists(query)))
			assert.equal(hrefFor(layout, first), href, `${query}, ${state}`);
	const [lost] = lists("how does xgboost work").failed;
	assert.equal(hrefFor(layout, lost), "/blog/xgboost");
	// The model's suggestions name the section they matched.
	const query = "bellman equation value function";
	for (const hit of lists(query).ready)
		assert.equal(hrefFor(layout, hit), sectionHref(layout, hit.chunk));
});
