import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { runnerImport } from "vite";
import {
	caption,
	evaluate,
	experiment,
	STEPS,
	trajectory,
} from "../src/registry/descent/model.ts";

const { surface } = (
	await runnerImport("./src/registry/descent/terrain.ts", {
		resolve: { alias: { "@": resolve("src") } },
	})
).module;

test("the surface keeps its size and its place while it turns", () => {
	for (const [width, height] of [
		[288, 218],
		[760, 360],
	]) {
		const corners = [-30.5, 19.5].flatMap((x) =>
			[3, 32].map((y) => ({ x, y, value: evaluate(x, y).value })),
		);
		const middle = { x: -5.5, y: 17, value: 0 };
		const heights = [],
			lifts = [];
		for (let degrees = 0; degrees < 360; degrees += 3) {
			const { project } = surface(width, height, (degrees * Math.PI) / 180);
			const at = project(middle);
			assert.ok(Math.abs(at.x - width / 2) < 1e-9);
			heights.push(at.y);
			for (const { x, y } of corners.map(project)) {
				assert.ok(x >= 0 && x <= width, `x ${x} at ${degrees}`);
				assert.ok(y >= 0 && y <= height, `y ${y} at ${degrees}`);
			}
			// The same height is as far above the middle in every view.
			lifts.push(at.y - project({ ...middle, value: 1 }).y);
		}
		for (const list of [heights, lifts])
			assert.ok(Math.max(...list) - Math.min(...list) < 1e-9);
	}
});

test("analytic slope matches the article's three bumps, including +23", () => {
	const article = (x, y) =>
		-7 * Math.exp(-((x - 8) ** 2 + (y - 20) ** 2) / 100) -
		4 * Math.exp(-((x + 19) ** 2 + (y - 17) ** 2) / 100) +
		23 * Math.exp(-((x + 7) ** 2 + (y + 10) ** 2) / 100);
	const h = 1e-5;
	for (const [x, y] of [
		[-6.2, 5],
		[-19, 17],
		[8, 20],
		[-7, -10],
		[0, 12],
	]) {
		const p = evaluate(x, y);
		assert.ok(Math.abs(p.value - article(x, y)) < 1e-12);
		assert.ok(
			Math.abs(p.dx - (article(x + h, y) - article(x - h, y)) / (2 * h)) < 1e-8,
		);
		assert.ok(
			Math.abs(p.dy - (article(x, y + h) - article(x, y - h)) / (2 * h)) < 1e-8,
		);
	}
});

test("the three methods start at rest and Nesterov samples ahead on the next step", () => {
	const [gd, ball, nag] = experiment("compare", -6.2);
	for (const path of [ball, nag])
		assert.deepEqual(path.slice(0, 2), gd.slice(0, 2));
	const [a, b, c] = nag;
	const x = b.x + 0.7 * (b.x - a.x),
		y = b.y + 0.7 * (b.y - a.y);
	const { dx, dy } = evaluate(x, y);
	assert.ok(Math.abs(c.x - (x - 0.7 * dx)) < 1e-12);
	assert.ok(Math.abs(c.y - (y - 0.7 * dy)) < 1e-12);
	assert.notDeepEqual(c, ball[2]);
	assert.deepEqual(trajectory(-6.2, 0.7, 0, true), gd);
});

test("all slider settings stay finite and plain descent goes downhill", () => {
	for (let i = 1; i <= 20; i++) {
		const [path] = experiment("surface", i / 10);
		assert.equal(path.length, STEPS + 1);
		for (let k = 1; k <= STEPS; k++)
			assert.ok(path[k].value <= path[k - 1].value + 1e-12);
	}
	for (let i = 0; i <= 18; i++) {
		const [gd, hb] = experiment("momentum", i / 20);
		assert.ok(hb.every((p) => Number.isFinite(p.value)));
		if (i === 0) assert.deepEqual(hb, gd);
	}
});

test("the ridge changes which valley each method reaches", () => {
	for (const [x, expected] of [
		[-6.3, [-4, -4, -4]],
		[-6.2, [-4, -7, -7]],
		[-6.1, [-7, -7, -7]],
	]) {
		const paths = experiment("compare", x);
		assert.deepEqual(
			paths.map((path) => Math.round(path[STEPS].value)),
			expected,
		);
	}
	assert.ok(experiment("momentum", 0.5)[1][STEPS].x < 0);
	assert.ok(experiment("momentum", 0.7)[1][STEPS].x > 0);
});

test("captions follow the current step, settings and visible paths", () => {
	const paths = experiment("compare", -6.2);
	assert.match(caption("compare", -6.2, paths, 0, []), /at rest/);
	assert.match(caption("compare", -6.2, paths, 40, []), /At step \$40\$/);
	const fast = experiment("momentum", 0.9);
	assert.ok(fast[1][17].y - fast[0][17].y > 10);
	assert.match(caption("momentum", 0.9, fast, 17, []), /to the right/);
	const filtered = caption("compare", -6.2, paths, 40, [1, 2]);
	assert.match(filtered, /Gradient descent/);
	assert.doesNotMatch(filtered, /Heavy ball|Nesterov/);
	assert.match(
		caption("momentum", 0, experiment("momentum", 0), 80, []),
		/coincide/,
	);
});
