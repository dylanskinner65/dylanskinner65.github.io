// Runs site search over the real posts, projects and talks, with the real
// search model, and checks what a visitor would see: keyword matches first,
// then pages close in meaning.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { before, test } from "node:test";
import { runnerImport } from "vite";

const load = async (path) =>
	(
		await runnerImport(path, {
			resolve: { alias: { "@": resolve("src") } },
		})
	).module;
const { buildKeywordIndex } = await load(
	"./src/features/search/utils/keywords.ts",
);
const { closeMatches } = await load("./src/features/search/utils/meaning.ts");
const { loadLayout, loadSearch } = await load(
	"./src/features/latent/api/data.ts",
);
const { SUGGESTIONS, suggestSearches } = await load(
	"./src/lib/search-terms.ts",
);

// Frontmatter here is one `key: value` per line; quoted values and lists are JSON.
function readDocument(kind, file) {
	const [, frontmatter, content] = readFileSync(
		`src/content/${kind}/${file}`,
		"utf8",
	).match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
	const fields = frontmatter
		.split("\n")
		.map((line) => line.match(/^(\w+):\s*(.*)$/))
		.filter(Boolean)
		.map(([, key, value]) => [
			key,
			/^["[]/.test(value) ? JSON.parse(value) : value,
		]);
	return { ...Object.fromEntries(fields), kind, content };
}
const documents = ["blog", "projects", "talks"].flatMap((kind) =>
	readdirSync(`src/content/${kind}`)
		.filter((file) => file.endsWith(".md"))
		.map((file) => readDocument(kind, file)),
);
const search = buildKeywordIndex(documents);
const keywords = (query) =>
	search(query).map((hit) => `${hit.kind}/${hit.slug}`);

let layout;
let engine;
before(async (t) => {
	t.mock.method(
		globalThis,
		"fetch",
		async (path) =>
			new Response(readFileSync(new URL(`../public${path}`, import.meta.url))),
	);
	[layout, engine] = await Promise.all([loadLayout(), loadSearch()]);
});
const meaning = (query) =>
	closeMatches(engine.search(query)?.docs ?? []).map(
		(hit) => layout.docs[hit.doc].id,
	);
/** Every page the site shows for a query, in order, once each. */
const results = (query) => [
	...new Set([...keywords(query), ...meaning(query)]),
];

const RL = [
	"blog/agents-are-just-a-while-loop",
	"blog/mdp-bo",
	"blog/ppo",
	"projects/deep-knots-rl",
	"talks/braid-representations-and-knot-theory",
	"talks/theoretical-math-and-deep-rl",
	"talks/using-deep-rl-to-generate-slice-surfaces",
];

test("an abbreviation finds the same pages, in the same order, as its full name", () => {
	for (const [name, ...others] of [
		["reinforcement learning", "RL", " rl "],
		["proximal policy optimization", "PPO"],
		["Markov decision process", "MDP", "MDPs", "Markov decision processes"],
		["kernel density estimation", "KDE", "KDEs", "kernel density estimator"],
		["L1 regularization", "L^1 regularization", "L1"],
	]) {
		assert.ok(results(name).length, name);
		for (const other of others)
			assert.deepEqual(results(other), results(name), other);
	}
});

test("RL finds PPO and every other reinforcement learning page, and nothing else", () => {
	assert.equal(results("RL")[0], "blog/mdp-bo");
	for (const query of ["RL", "reinforcement learning", "deep RL", "DRL"])
		assert.deepEqual(results(query).sort(), RL, query);
});

test("each topic leads with its own post", () => {
	for (const [query, id] of [
		["PPO", "blog/ppo"],
		["clipped objective", "blog/ppo"],
		["clipped surrogate objective", "blog/ppo"],
		["PPO clipped objective", "blog/ppo"],
		["MDP", "blog/mdp-bo"],
		["KDE", "blog/kernel-density-estimation"],
		["boosted trees", "blog/xgboost"],
		["ML", "blog/gradient-boosting"],
		["introduction to reinforcment learning", "blog/mdp-bo"],
		["MLE", "blog/mle"],
		["AIC", "blog/aic-bic"],
		["knot theory", "blog/intro-to-knots"],
	])
		assert.equal(results(query)[0], id, query);
	assert.ok(results("boosted trees").includes("blog/gradient-boosting"));
});

test("a narrow term doesn't list every page about its topic", () => {
	assert.deepEqual(results("clipped objective"), ["blog/ppo"]);
});

test("a broad category only answers a search for its own words", () => {
	// Tagged "Math & ML", but not about machine learning.
	const tagged = "blog/prompting-an-agent";
	assert.ok(results("ML").includes(tagged));
	assert.ok(!results("machine learning").includes(tagged));
	for (const id of keywords("machine learning"))
		assert.ok(results("ML").includes(id), id);
});

test("abbreviations match whole words only", () => {
	// Each of these contains "rl" or sits beside a page that does.
	for (const query of ["kernel", "kernel density", "KDE"])
		assert.ok(!results(query).some((id) => RL.includes(id)), query);
	for (const query of ["RL", "PPO", "MDP", "clipped objective"])
		assert.ok(
			!results(query).includes("blog/kernel-density-estimation"),
			query,
		);
	// "deep RL" isn't a misspelt "deep learning".
	assert.ok(!results("deep RL").includes("projects/pitch-predictor"));
	assert.deepEqual(results("rlx"), []);
	assert.deepEqual(results("ppox"), []);
});

test("nonsense finds nothing, and every suggestion finds something", () => {
	for (const query of ["zzqxv", "banana bread", "SchoolAI"]) {
		assert.deepEqual(results(query), [], query);
		assert.equal(suggestSearches(query).length, 4, query);
	}
	for (const suggestion of SUGGESTIONS)
		assert.ok(results(suggestion).length, suggestion);
});

test("suggestions that share a word with the query come first", () => {
	assert.equal(suggestSearches("gradient zzqxv")[0], "gradient boosting");
	assert.ok(!suggestSearches("Knot theory").includes("knot theory"));
});
