import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	estimate,
	freedmanDiaconis,
	histogram,
	kernel,
	kernels,
	nextPoint,
	observation,
	startingPoints,
} from "../src/registry/kde/model.ts";

const sample = JSON.parse(readFileSync("src/registry/kde/sample.json", "utf8"));
function close(actual, expected, tolerance = 1e-12) {
	assert.ok(
		Math.abs(actual - expected) < tolerance,
		`${actual} differs from ${expected}`,
	);
}

test("the seed-70 sample reproduces the plotted 14 bins and the separate rule-of-thumb width", () => {
	assert.equal(sample.length, 1200);
	const { width, bins } = freedmanDiaconis(sample);
	close(width, 1.4303876051024769);
	assert.equal(bins, 10);
	assert.deepEqual(
		histogram(sample, 14).map((b) => b.count),
		[6, 13, 74, 131, 116, 70, 96, 153, 97, 41, 3, 35, 266, 99],
	);
});

test("right-closed bins include both extremes and density bars have unit area at every setting", () => {
	assert.deepEqual(
		histogram([0, 1, 2, 3, 4], 4).map((b) => b.count),
		[2, 1, 1, 1],
	);
	for (let i = 4; i <= 65; i++) {
		const bins = histogram(sample, i);
		assert.equal(
			bins.reduce((sum, b) => sum + b.count, 0),
			1200,
		);
		close(
			bins.reduce((sum, b) => sum + (b.right - b.left) * b.density, 0),
			1,
		);
	}
});

test("kernel heights and support match the definitions in the article", () => {
	close(kernel(1, "Gaussian"), Math.exp(-0.5) / Math.sqrt(2 * Math.PI));
	assert.equal(kernel(1, "Uniform"), 0.5);
	assert.equal(kernel(-0.5, "Triangular"), 0.5);
	assert.equal(kernel(0.5, "Epanechnikov"), 0.5625);
	for (const kind of kernels) {
		close(kernel(-0.23, kind), kernel(0.23, kind));
		if (kind !== "Gaussian") assert.equal(kernel(1.01, kind), 0);
	}
});

test("the KDE sums equally weighted kernels and integrates to one for every shape", () => {
	for (const kind of kernels) {
		for (const h of [0.1, 0.5, 1.5, 3]) {
			const points = [-1, 0, 0, 2];
			const curve = estimate(points, h, kind, [-30, 30], 12000);
			let area = 0;
			for (let i = 1; i < curve.length; i++) {
				const a = curve[i - 1],
					b = curve[i];
				area += ((b.x - a.x) * (b.y + a.y)) / 2;
			}
			close(area, 1, 0.001);
			if (kind !== "Uniform") {
				const expected =
					points.reduce((sum, v) => sum + kernel(-v / h, kind), 0) /
					(points.length * h);
				close(curve[6000].y, expected);
			}
		}
	}
});

test("the uniform curve shows exact jumps even when a window extends off the plot", () => {
	assert.deepEqual(estimate([0, 1], 1, "Uniform", [0.5, 1.5]), [
		{ x: 0.5, y: 0.5 },
		{ x: 1, y: 0.5 },
		{ x: 1, y: 0.25 },
		{ x: 1.5, y: 0.25 },
	]);
});

test("adding a point keeps keyboard order and dragging stays on the observation scale", () => {
	const points = [...startingPoints].reverse();
	// The midpoint falls halfway between two slider steps.
	close(nextPoint(points), (3.15 + 6.8) / 2, 0.00501);
	assert.deepEqual(points, [...startingPoints].reverse());
	assert.equal(observation(-1), 0);
	assert.equal(observation(10.9), 10);
	assert.equal(observation(6.124), 6.12);
});
