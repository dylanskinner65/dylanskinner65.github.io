import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { runnerImport } from "vite";

const imports = { resolve: { alias: { "@": resolve("src") } } };
const { module: model } = await runnerImport(
	"./src/registry/spiral/model.ts",
	imports,
);
const near = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-6, message);
const size = { width: 700, height: 520 };

test("every point matches the original Plotly graph", () => {
	const file = "public/media/blog/prime-spiral/prime-spiral-graph.html";
	assert.ok(existsSync(file));
	const page = readFileSync(file, "utf8");
	const trace = page.slice(page.lastIndexOf("Plotly.newPlot"));
	const list = (key) =>
		JSON.parse(trace.match(new RegExp(`"${key}":(\\[[-\\d.,e]+\\])`))[1]);
	const [x, y] = [list("x"), list("y")];
	assert.equal(x.length, 25000);
	assert.equal(y.length, 25000);
	assert.equal(model.points.length, 25000);
	for (let i = 0; i < x.length; i++) {
		near(model.points[i].x, x[i], `x of point ${i}`);
		near(model.points[i].y, y[i], `y of point ${i}`);
	}
	assert.deepEqual(model.primes.slice(0, 5), [2, 3, 5, 7, 11]);
	assert.equal(model.primes.at(-1), 287117);
});

test("the caption's 20 spirals and 280 rays are real", () => {
	// Every 44 steps is nearly 7 turns, and every 710 is even closer to 113.
	for (const [step, turns, arms, drift] of [
		[44, 7, 20, 0.018],
		[710, 113, 280, 0.0001],
	]) {
		assert.ok(Math.abs(step - turns * 2 * Math.PI) < drift);
		const rest = model.primes.filter((p) => step % p !== 0);
		assert.equal(new Set(rest.map((p) => p % step)).size, arms);
	}
	assert.match(model.pattern(0, false), /\$280\$ rays/);
	assert.match(model.pattern(2, false), /\$20\$ spirals/);
	assert.match(model.pattern(4, false), /single primes/);
});

test("an empty view says how to get back, and claims no pattern", () => {
	assert.deepEqual(model.inView({ x: 0, y: 1000, zoom: 4 }, size), []);
	for (const zoom of [0, 2, 4]) {
		const hint = model.pattern(zoom, true);
		assert.match(hint, /Zoom out or use Reset/);
		assert.doesNotMatch(hint, /rays|spirals|single/);
	}
});

test("the view starts on every prime, stays round and keeps y upward", () => {
	assert.equal(model.inView(model.whole, size).length, 25000);
	const { x, y } = model.viewFrame({ x: 40, y: -10, zoom: 3 }, size);
	near(x(40), 350);
	near(y(-10), 260);
	near(x(41) - x(40), y(0) - y(1));
	assert.ok(y(5) < y(0));
	// 100 times closer, one pixel covers 100 times less.
	near(
		model.unit(model.whole, size) / 100,
		model.unit({ ...model.whole, zoom: 2 }, size),
	);
});

test("the primes in view are the ones a full search finds", () => {
	for (const view of [
		{ x: 0, y: 0, zoom: 4 },
		{ x: 1200, y: -900, zoom: 2.3 },
		{ x: -90000, y: 40000, zoom: 0.7 },
	]) {
		const { x, y } = model.viewFrame(view, size);
		const want = model.points.flatMap((p, i) =>
			x(p.x) >= 0 && x(p.x) <= 700 && y(p.y) >= 0 && y(p.y) <= 520 ? [i] : [],
		);
		assert.ok(want.length > 5);
		assert.deepEqual(model.inView(view, size), want);
	}
});

test("a press takes the nearest prime within reach", () => {
	const all = model.points.map((_, i) => i);
	const { x, y } = model.position(23);
	assert.equal(model.primes[model.nearest({ x: x + 1, y }, all, 2)], 23);
	assert.equal(model.nearest({ x: x + 1, y }, all, 0.5), null);
	assert.equal(model.nearest({ x, y }, [], 100), null);
});

test("nobody can pan or zoom out of the spiral", () => {
	const far = { x: 1e9, y: -1e9 };
	const out = model.limit({ ...far, zoom: -1 });
	assert.ok(out.x === 0 && out.y === 0 && out.zoom === 0);
	assert.deepEqual(model.limit({ ...far, zoom: 1 }), {
		x: 270000,
		y: -270000,
		zoom: 1,
	});
	assert.equal(model.limit({ ...far, zoom: 9 }).zoom, 4);
	// The last prime can still reach the middle of the view.
	const last = { ...model.points.at(-1), zoom: 4 };
	assert.deepEqual(model.limit(last), last);
});

test("a zoom moves evenly toward one fixed point", () => {
	const from = { x: 5000, y: -2000, zoom: 2 };
	const to = { x: 0, y: 0, zoom: 4 };
	assert.deepEqual(model.between(from, to, 1), to);
	const start = model.between(from, to, 0);
	near(start.x, 5000);
	assert.equal(model.between(from, to, 0.5).zoom, 3);
	// The point that both views show in the same place stays there throughout.
	const fixed = -(5000 * 1e-4) / (1e-2 - 1e-4);
	const pixel = (view) => model.viewFrame(view, size).x(fixed);
	for (const t of [0, 0.3, 0.8, 1])
		assert.ok(Math.abs(pixel(model.between(from, to, t)) - pixel(to)) < 0.01);
	near(model.between(from, { ...from, x: 0 }, 0.25).x, 3750);
});
