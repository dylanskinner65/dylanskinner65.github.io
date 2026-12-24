import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runnerImport } from "vite";

const {
	module: {
		observed,
		train,
		rates,
		fitTree,
		trainAdaBoost,
		samples,
		results,
		testSize,
	},
} = await runnerImport("./src/registry/boosting/model.ts");
const sum = (values) => values.reduce((s, v) => s + v, 0);
function close(actual, expected) {
	assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} vs ${expected}`);
}

test("tree outputs are leaf means, with a minimum of two points", () => {
	assert.deepEqual(
		fitTree([1, 3, 8, 10, 20, 22, 30, 32]),
		[2, 2, 9, 9, 21, 21, 31, 31],
	);
	assert.deepEqual(fitTree([9, 0, 0]), [3, 3, 3]);
});

test("every tree is trained on the preceding residuals and scaled once", () => {
	for (const rate of rates) {
		const run = train(rate);
		assert.equal(run.length, 21);
		assert.ok(run[0].fit.every((y) => y === sum(observed) / observed.length));
		for (const [i, step] of run.entries()) {
			const residuals = observed.map((y, j) => y - step.fit[j]);
			assert.deepEqual(step.residuals, residuals);
			close(step.mse, sum(residuals.map((v) => v * v)) / observed.length);
			if (i === 20) break;
			const correction = fitTree(residuals);
			assert.deepEqual(
				run[i + 1].fit,
				step.fit.map((v, j) => v + rate * correction[j]),
			);
			assert.ok(run[i + 1].mse <= step.mse + 1e-10);
		}
	}
	const example = train(0.6);
	close(example[1].mse, 2.44668888888889);
	close(example[2].mse, 1.601142734776335);
	assert.equal(example[2].fit[17].toFixed(2), "6.31");
});

test("AdaBoost normalizes exponential weights and gives the misses half the next round", () => {
	const rounds = trainAdaBoost();
	assert.equal(rounds.length, 6);
	const margins = samples.map(() => 0);
	for (const step of rounds) {
		const weights = margins.map((v) => Math.exp(-v));
		const total = sum(weights);
		const misses = samples.map((p, i) => {
			close(step.weights[i], weights[i] / total);
			const classified =
				p[step.axis] > step.cut ? step.positiveAbove : !step.positiveAbove;
			return classified !== p.positive;
		});
		assert.deepEqual(step.missed, misses);
		const error = sum(weights.filter((_, i) => misses[i])) / total;
		close(error, step.error);
		assert.ok(error > 0 && error < 0.5);
		const beta = 0.5 * Math.log((1 - error) / error);
		misses.forEach((miss, i) => {
			margins[i] += miss ? -beta : beta;
		});
		const updated = margins.map((v) => Math.exp(-v));
		close(sum(updated.filter((_, i) => misses[i])) / sum(updated), 0.5);
	}
});

test("Olivetti counts and mean fit times match saved notebook outputs", () => {
	const { cells } = JSON.parse(
		readFileSync(
			"public/media/blog/gradient-boosting/gradient-boosting.ipynb",
			"utf8",
		),
	);
	for (const [i, name] of ["rf", "gbc"].entries()) {
		const output = (method) =>
			cells.find((c) => c.source.join("").includes(`${name}.${method}(`))
				.outputs[0];
		const match = output("fit")
			.text.join("")
			.match(/^(?:(\d+)min )?([\d.]+)\s*s .*per loop/);
		close(results[i].seconds, Number(match[1] || 0) * 60 + Number(match[2]));
		close(
			results[i].correct / testSize,
			Number(output("score").data["text/plain"][0]),
		);
	}
});
