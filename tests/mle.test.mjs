import assert from "node:assert/strict";
import test from "node:test";
import { runnerImport } from "vite";

const {
	module: { L, slope, original },
} = await runnerImport("./src/registry/mle/model.ts");
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

test("ranking reverses after the first tail and the last two flips", () => {
	const sequence = (p, n) =>
		original.slice(0, n).reduce((v, h) => v * (h ? p : 1 - p), 1);
	for (const [n, fair, biased] of [
		[2, 0.25, 0.81],
		[3, 0.125, 0.081],
		[4, 0.0625, 0.0729],
		[5, 0.03125, 0.00729],
	]) {
		close(sequence(0.5, n), fair);
		close(sequence(0.9, n), biased);
		const heads = original.slice(0, n).filter(Boolean).length;
		close(L(0.5, heads, n), fair);
		close(L(0.9, heads, n), biased);
	}
});

test("each editable sample peaks at the fraction of heads, including the boundaries", () => {
	for (let h = 0; h <= 5; h++) {
		const peak = L(h / 5, h, 5);
		for (let i = 0; i <= 100; i++)
			if (i !== h * 20) assert.ok(L(i / 100, h, 5) < peak);
	}
	assert.equal(L(0, 0, 5), 1);
	assert.equal(L(1, 5, 5), 1);
});

test("the tangent matches finite differences and the log preserves the peak", () => {
	const epsilon = 1e-6;
	for (let i = 1; i < 100; i++) {
		const p = i / 100;
		close(
			slope(p),
			(L(p + epsilon, 3, 5) - L(p - epsilon, 3, 5)) / (2 * epsilon),
		);
		close(Math.log(L(p, 3, 5)), 3 * Math.log(p) + 2 * Math.log1p(-p));
	}
	close(slope(0.6), 0);
	close(L(0.6, 3, 5), 0.03456);
});

test("repeating the five tosses concentrates the likelihood at the same estimate", () => {
	const relative = (n) => L(0.5, n * 0.6, n) / L(0.6, n * 0.6, n);
	close(relative(5), 0.904224537);
	close(relative(20), relative(5) ** 4);
	close(relative(100), 0.133513677);
	close(L(0.7, 7, 10), 0.0022235661);
});
