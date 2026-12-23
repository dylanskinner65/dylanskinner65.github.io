import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { runnerImport } from "vite";

const load = async (file) =>
	(await runnerImport(file, { resolve: { alias: { "@": resolve("src") } } }))
		.module;
const { forest, nodes, outOfBag, route, seeds, tally } = await load(
	"./src/registry/forest/model.ts",
);
const { newPatient, patients, split } = await load(
	"./src/registry/tree/model.ts",
);
const opening = forest(seeds[0]);

test("the opening sample, split costs and vote follow the same trees", () => {
	const first = opening[0];
	assert.deepEqual(
		first.sample.map((p) => p.id),
		[6, 3, 4, 3, 5, 6],
	);
	assert.deepEqual(
		first.split.candidates.map((c) => [c.feature, c.cost.toFixed(3)]),
		[
			[3, "0.250"],
			[0, "0.400"],
		],
	);
	const votes = opening.map((tree) => route(tree, newPatient).prediction);
	assert.deepEqual(votes, [true, false, true, false, true]);
	assert.deepEqual(tally(votes), { yes: 3, no: 2, result: true });
	assert.equal(tally(votes.slice(0, 2)).result, null);
	assert.deepEqual(outOfBag(opening, patients[2]), [
		null,
		false,
		null,
		true,
		null,
	]);
});

test("every displayed question minimizes weighted Gini among its eligible draws", () => {
	for (const seed of seeds) {
		const trees = forest(seed);
		assert.equal(trees.length, 5);
		for (const tree of trees) {
			assert.equal(tree.sample.length, 6);
			assert.ok(tree.split);
			assert.ok(
				tree.sample.every((p) => patients.some((known) => known.id === p.id)),
			);
			for (const node of nodes(tree)) {
				if (!node.split) {
					assert.ok(node.sample.every((p) => p.attack === node.prediction));
					continue;
				}
				const { candidates, children } = node.split;
				assert.ok(candidates.length > 0 && candidates.length <= 2);
				assert.equal(
					new Set(candidates.map((c) => c.feature)).size,
					candidates.length,
				);
				for (const c of candidates) {
					const { cost, groups } = split(node.sample, c.feature);
					assert.ok(groups.every((g) => g.length > 0));
					assert.equal(c.cost, cost);
					assert.ok(cost >= candidates[0].cost);
				}
				assert.deepEqual(
					children.map((child) => child.sample),
					split(node.sample, candidates[0].feature).groups,
				);
			}
			for (const patient of [...patients, newPatient]) {
				const { path, prediction } = route(tree, patient);
				assert.equal(path[0], tree);
				path.slice(0, -1).forEach(({ split }, i) => {
					const yes = patient.values[split.candidates[0].feature];
					assert.equal(path[i + 1], split.children[yes ? 0 : 1]);
				});
				assert.equal(prediction, path.at(-1).prediction);
			}
		}
	}
});

test("out-of-bag rows exclude every tree trained on that patient, including repeated draws", () => {
	for (const seed of seeds) {
		const trees = forest(seed);
		for (const patient of patients) {
			const votes = outOfBag(trees, patient);
			const eligible = trees.filter(
				(t) => !t.sample.some((p) => p.id === patient.id),
			);
			assert.ok(eligible.length);
			assert.deepEqual(
				votes.filter((v) => v !== null),
				eligible.map((tree) => route(tree, patient).prediction),
			);
			const { yes, no, result } = tally(votes);
			assert.equal(yes + no, eligible.length);
			assert.equal(result, yes === no ? null : yes > no);
		}
	}
});

test("digit predictions reproduce the article's 98.3% and the six confusion matrix errors", () => {
	const { images, size } = JSON.parse(
		readFileSync("src/registry/forest/digits.json", "utf8"),
	);
	assert.equal(size, 360);
	for (const image of images) {
		assert.match(image.pixels, /^[0-9a-g]{64}$/);
		assert.match(image.predictions, /^\d{100}$/);
	}
	const errors = (n) =>
		images.filter((img) => Number(img.predictions[n - 1]) !== img.actual);
	assert.equal(size - errors(1).length, 281);
	assert.equal(size - errors(100).length, 354);
	assert.deepEqual(
		errors(100)
			.map((img) => img.actual + img.predictions[99])
			.sort(),
		["04", "04", "30", "79", "89", "95"],
	);
});
