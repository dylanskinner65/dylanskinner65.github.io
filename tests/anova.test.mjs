import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runnerImport } from "vite";

const {
	module: { critical, heights, stats, grand },
} = await runnerImport("./src/registry/anova/model.ts");
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} vs ${b}`);

test("both copies of the R example use the trees in stack() order", () => {
	const post = readFileSync("src/content/blog/one-factor-anova-r.md", "utf8");
	const vectors = [
		...post.matchAll(/^(Control|Deficient|Slow_release) <- c\(([\d.,\s]+)\)/gm),
	];
	assert.deepEqual(
		vectors.map((m) => m[1]),
		Array(2).fill(["Control", "Deficient", "Slow_release"]).flat(),
	);
	assert.deepEqual(
		vectors.map((m) => m[2].split(",").map(Number)),
		[...heights, ...heights],
	);
});

test("matches anova(lm(Height ~ Method)) and qf(.95, 2, 27)", () => {
	const { centers, between, within, F, p } = stats(1, 1);
	for (const [i, v] of centers.entries()) close(v, [17.31, 11.7, 17.8][i]);
	close(between, 229.7406666666667);
	close(within, 439.389);
	close(F, 7.05866328014584);
	close(p, 0.00342038570211569);
	close(critical, 3.3541308285292);
});

test("changing spread holds the means fixed and can reverse the decision", () => {
	const original = stats(1, 1),
		more = stats(1.5, 1);
	assert.deepEqual(more.centers, original.centers);
	close(more.within, original.within * 2.25);
	close(more.p, 0.05955639763341981);
	assert.ok(more.F < critical && original.F > critical);
	const equal = stats(1, 0);
	assert.deepEqual(equal.centers, [grand, grand, grand]);
	assert.equal(equal.F, 0);
	assert.equal(equal.p, 1);
});

test("plotted heights give the table sums, even at the controls' limits", () => {
	for (const spread of [0.5, 1.75]) {
		for (const gap of [0, 1.5]) {
			const { groups, centers, between, within, p } = stats(spread, gap);
			const all = groups.flat();
			assert.ok(all.every((x) => x >= 0 && x <= 36));
			assert.ok(p > 0 && p <= 1);
			for (const [j, xs] of groups.entries())
				close(xs.reduce((a, b) => a + b, 0) / xs.length, centers[j]);
			close(
				all.reduce((s, x) => s + (x - grand) ** 2, 0),
				between + within,
			);
		}
	}
});
