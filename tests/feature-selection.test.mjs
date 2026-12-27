import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { runnerImport } from "vite";

const { module: model } = await runnerImport(
	"./src/registry/selection/model.ts",
	{
		resolve: { alias: { "@": resolve("src") } },
	},
);
const close = (actual, expected, tolerance = 1e-7) =>
	assert.ok(
		Math.abs(actual - expected) < tolerance,
		`${actual} vs ${expected}`,
	);

test("the three marginal fits use all complete Auto MPG records", () => {
	assert.equal(model.cars.length, 392);
	const [weight, hp, year] = model.regressions;
	close(weight.slope, -0.007647343);
	close(hp.slope, -0.157844733);
	close(year.slope, 1.230035463);
	for (const [j, fit] of model.regressions.entries()) {
		const residuals = model.cars.map(
			(car) => car.mpg - fit.predict(car.values[j]),
		);
		close(
			residuals.reduce((a, b) => a + b, 0),
			0,
		);
		close(
			residuals.reduce((sum, r, i) => sum + r * model.cars[i].values[j], 0),
			0,
			1e-6,
		);
	}
});
test("the walkthrough reproduces the summaries and keeps the unrounded AIC difference", () => {
	const fits = model.fits;
	assert.deepEqual(
		fits.map((fit) => [
			fit.features.length,
			Math.round(fit.aic),
			Math.round(fit.bic),
		]),
		[
			[8, 2059, 2095],
			[7, 2057, 2089],
			[6, 2056, 2084],
			[5, 2056, 2080],
		],
	);
	for (const [i, p] of [0.694, 0.421, 0.122].entries()) {
		const candidate = fits[i].features.find(
			(x) => !fits[i + 1].features.some((v) => v.index === x.index),
		);
		close(candidate.p, p, 0.0005);
		assert.ok(Math.abs(candidate.estimate) < candidate.halfWidth);
	}
	close(fits[3].aic - fits[2].aic, 0.44, 0.005);
	close(fits[3].bic - fits[2].bic, -3.53, 0.005);
});
test("the Lasso slider reaches every knot, including the BIC choice, with interpolation in penalty units", () => {
	const {
		knots,
		project,
		path,
		nearestIndex,
		slopesAt,
		selectedIndex,
		selectedPenalty,
	} = model;
	for (const { alpha, slopes } of knots)
		assert.deepEqual(path[nearestIndex(project(alpha))].slopes, slopes);
	close(selectedPenalty, 0.033224869);
	assert.deepEqual(
		path[selectedIndex].slopes
			.map((v, i) => (v === 0 ? model.names[i] : null))
			.filter(Boolean),
		["Europe"],
	);
	assert.equal(path[0].slopes.filter(Boolean).length, 8);
	assert.equal(path.at(-1).slopes.filter(Boolean).length, 0);
	const low = knots.at(-1);
	for (const [j, v] of slopesAt(selectedPenalty / 2).entries()) {
		close(v, (low.slopes[j] + path[selectedIndex].slopes[j]) / 2);
	}
});
test("every Lasso slider position has a distinct visible and spoken penalty", () => {
	const labels = model.penalties.map(model.formatPenalty);
	assert.equal(new Set(labels).size, labels.length);
	assert.equal(labels[model.selectedIndex], "0.033225");
});
test("the test comparison pairs each prediction with its car and repeats selection on training rows", () => {
	assert.equal(model.actual.length, 79);
	assert.deepEqual(model.counts, [8, 3, 7]);
	for (const [i, expected] of [
		13.19065182, 12.97720184, 13.00823969,
	].entries()) {
		assert.equal(model.predictions[i].length, model.actual.length);
		close(model.scores[i], expected);
	}
});
