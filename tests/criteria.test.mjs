import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { runnerImport } from "vite";

const { module: model } = await runnerImport(
	"./src/registry/criteria/model.ts",
	{
		resolve: { alias: { "@": resolve("src") } },
	},
);
const close = (actual, expected) =>
	assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} vs ${expected}`);

test("each polynomial's AIC follows from its residuals, counting the intercept", () => {
	const { curves, predictor, response, evaluate, bestAic } = model;
	const n = response.length;
	assert.equal(n, 36);
	assert.equal(curves.length, 9);
	let previous = Infinity;
	for (const [i, { coefficients, aic }] of curves.entries()) {
		assert.equal(coefficients.length, i + 2);
		const rss = response.reduce(
			(total, y, index) =>
				total + (y - evaluate(coefficients, predictor(index))) ** 2,
			0,
		);
		assert.ok(rss <= previous);
		previous = rss;
		close(aic, n * (Math.log((2 * Math.PI * rss) / n) + 1) + 2 * (i + 2));
	}
	assert.equal(bestAic, curves[2].aic);
});

test("the starting gain comes from the cylinder term in the feature selection example", () => {
	const { fits, cars } = JSON.parse(
		readFileSync("src/registry/selection/auto-mpg.json", "utf8"),
	);
	assert.equal(cars.length, 392);
	const { a, b } = model.changes(cars.length, model.carGain);
	close(a, fits[2].aic - fits[3].aic);
	close(b, fits[2].bic - fits[3].bic);
	assert.ok(a < 0 && b > 0);
});

test("the dot can hit and cross each exact tie for every sample size", () => {
	const { sizes, changes, gainAt } = model;
	assert.equal(sizes[0], 10);
	assert.equal(sizes.at(-1), 10000);
	assert.ok(sizes.includes(392));
	for (const n of sizes) {
		for (const [key, threshold] of [
			["a", 2],
			["b", Math.log(n)],
		]) {
			const delta = (step) => changes(n, gainAt(threshold + step, n))[key];
			assert.ok(delta(-0.01) > 0);
			assert.equal(delta(0), 0);
			assert.ok(delta(0.01) < 0);
		}
		assert.equal(gainAt(-1, n), 0);
		assert.equal(gainAt(11, n), 10);
	}
});

test("housing scores, ranks and vertical gaps agree with the notebook", () => {
	const { models, fullMask, rankings, observations } = model;
	assert.equal(observations, 20640);
	assert.equal(fullMask, 255);
	assert.equal(models[fullMask].AIC.toFixed(5), "45265.54161");
	assert.equal(models[fullMask].BIC.toFixed(5), "45336.95649");
	for (const { mask, AIC, BIC } of models) {
		const k = 1 + mask.toString(2).replaceAll("0", "").length;
		close(BIC - AIC, k * (Math.log(observations) - 2));
	}
	for (const { criterion, best, points } of rankings) {
		assert.equal(best.mask, fullMask ^ (1 << 4));
		assert.equal(points[fullMask].rank, 2);
		assert.equal(
			points[fullMask].gap.toFixed(2),
			criterion === "AIC" ? "1.30" : "9.23",
		);
		const sorted = models.map((m) => m[criterion]).sort((a, b) => a - b);
		for (const [mask, point] of points.entries()) {
			assert.equal(point.mask, mask);
			assert.equal(point.score, models[mask][criterion]);
			assert.equal(sorted[point.rank - 1], point.score);
			assert.equal(Math.round(point.x), models[mask].count);
			close(10 ** point.height - 1, point.score - sorted[0]);
		}
	}
});
