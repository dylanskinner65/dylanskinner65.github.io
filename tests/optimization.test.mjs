import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { runnerImport } from "vite";

const {
	module: {
		about,
		along,
		contour,
		direction,
		formula,
		height,
		kind,
		projection,
		rosenbrock,
		slope,
		valleys,
	},
} = await runnerImport("./src/registry/optimization/model.ts", {
	resolve: { alias: { "@": resolve("src") } },
});
const post = readFileSync("src/content/blog/unconstrained-opt.md", "utf8");
const close = (a, b, within = 1e-9) =>
	assert.ok(Math.abs(a - b) < within, `${a} vs ${b}`);
const range = (from, to, step) =>
	Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) =>
		Number((from + i * step).toFixed(10)),
	);

/** The Hessian by central differences, so it doesn't share the formulas above. */
function hessian(f, x, y, h = 1e-3) {
	const xx = (f(x + h, y) - 2 * f(x, y) + f(x - h, y)) / h ** 2,
		yy = (f(x, y + h) - 2 * f(x, y) + f(x, y - h)) / h ** 2,
		xy =
			(f(x + h, y + h) - f(x + h, y - h) - f(x - h, y + h) + f(x - h, y - h)) /
			(4 * h ** 2);
	return [xx, xy, yy];
}
function gradient(f, x, y, h = 1e-5) {
	return [
		(f(x + h, y) - f(x - h, y)) / (2 * h),
		(f(x, y + h) - f(x, y - h)) / (2 * h),
	];
}

test("Figure 1 has the two minimizers and the values in the article", () => {
	assert.equal(valleys(-1, false), 0);
	close(valleys(1, false), 0.8);
	assert.match(post, /f\(1\)=0\.8\$ and \$f\(-1\)=0\$/);
	for (const equal of [false, true]) {
		const f = (x) => valleys(x, equal);
		for (const x of [-1, 1])
			for (const step of [0.01, 0.1, 0.3])
				assert.ok(f(x - step) > f(x) && f(x + step) > f(x), `at ${x}`);
		// Nothing is lower, on the plot or a long way off it.
		const lowest = equal ? [-1, 1] : [-1];
		for (const x of range(-20, 20, 0.01))
			assert.ok(f(x) > 0 || (lowest.includes(x) && f(x) === 0), `f(${x})`);
	}
	// The caption calls x = 0 a local maximum when the depths are equal.
	assert.ok(valleys(0, true) > valleys(0.01, true));
	assert.ok(valleys(0, true) > valleys(-0.01, true));
});

test("Figure 2 cuts the bowl along the arrow and finds the steepest way down", () => {
	for (const degrees of range(0, 360, 1)) {
		const q = direction(degrees);
		close(Math.hypot(q.x, q.y), 1);
		for (const t of [-0.38, 0.25, 1.08])
			close(along(t, degrees), (1 + t * q.x) ** 2 + (t * q.y) ** 2);
		close(
			(along(1e-5, degrees) - along(-1e-5, degrees)) / 2e-5,
			slope(degrees),
			1e-8,
		);
		if (degrees !== 180) assert.ok(slope(degrees) > slope(180));
	}
	// Steepest descent is -∇f/|∇f| = -(2, 0)/2, and its slope is -|∇f|.
	assert.deepEqual(direction(180), { x: -1, y: 0 });
	assert.equal(slope(180), -2);
	// Exactly level, so the words don't depend on how cos 90° rounds.
	for (const degrees of [90, 270]) {
		assert.equal(slope(degrees), 0);
		assert.ok(along(0.1, degrees) > 1);
	}
});

test("Figures 3 and 4 name the origin from what the surface does around it", () => {
	const shapes = [];
	for (const first of range(-4, 4, 0.5))
		for (const second of range(-4, 4, 0.5))
			shapes.push({ first, second, fourth: 0 });
	for (const fourth of [-1, 0, 1]) shapes.push({ first: 2, second: 0, fourth });
	for (const [first, second] of [
		[8, 4],
		[-8, -4],
		[8, -4],
	])
		shapes.push({ first, second, fourth: 0 });
	for (const shape of shapes) {
		const f = (x, y) => height(shape, x, y);
		const [xx, xy, yy] = hessian(f, 0, 0);
		close(xx, shape.first, 1e-5);
		close(xy, 0, 1e-5);
		close(yy, shape.second, 1e-5);
		for (const d of gradient(f, 0, 0)) close(d, 0);
		const around = range(0, 355, 5).map((degrees) => {
			const q = direction(degrees);
			return f(q.x / 10, q.y / 10);
		});
		const low = Math.min(...around),
			high = Math.max(...around);
		const seen =
			low > 0
				? "Strict minimum"
				: high < 0
					? "Strict maximum"
					: low < 0 && high > 0
						? "Saddle point"
						: high > 0
							? "Line of minima"
							: low < 0
								? "Line of maxima"
								: "Flat plane";
		assert.equal(kind(shape), seen, JSON.stringify(shape));
	}
});

test("the fourth power changes the answer but not the Hessian", () => {
	const names = [-1, 0, 1].map((fourth) =>
		kind({ first: 2, second: 0, fourth }),
	);
	assert.deepEqual(names, ["Saddle point", "Line of minima", "Strict minimum"]);
	assert.match(post, /f\(x,y\)=x\^2\+y\^4\$ and \$g\(x,y\)=x\^2-y\^4/);
	assert.equal(formula({ first: 2, second: 0, fourth: 1 }), "f(x,y)=x^2+y^4");
	assert.equal(formula({ first: 2, second: 0, fourth: -1 }), "f(x,y)=x^2-y^4");
	assert.equal(
		formula({ first: -8, second: -4, fourth: 0 }),
		"f(x,y)=-4x^2-2y^2",
	);
	assert.equal(
		formula({ first: 3, second: -2, fourth: 0 }),
		"f(x,y)=1.5x^2-y^2",
	);
	assert.equal(formula({ first: 0, second: 1, fourth: 0 }), "f(x,y)=0.5y^2");
	assert.equal(formula({ first: 0, second: 0, fourth: 0 }), "f(x,y)=0");
});

test("a surface stays inside its drawing and keeps its size as it turns", () => {
	const shapes = [
		[{ first: 8, second: 4, fourth: 0 }, 0.18],
		[{ first: -8, second: -4, fourth: 0 }, 0.18],
		[{ first: 8, second: -4, fourth: 0 }, 0.18],
		[{ first: 4, second: 4, fourth: 0 }, 0.362],
		[{ first: -4, second: 0, fourth: 0 }, 0.362],
		[{ first: 2, second: 0, fourth: -1 }, 0.362],
		[{ first: 0, second: 0, fourth: 0 }, 0.362],
	];
	const edge = range(-1, 1, 0.25);
	for (const [width, tall] of [
		[288, 224],
		[358, 224],
		[610, 305],
	])
		for (const [shape, lift] of shapes)
			for (const tilt of [8, 29, 78]) {
				const still = projection(width, tall, shape, lift, 32, tilt);
				for (const angle of range(0, 350, 10)) {
					const { project } = projection(width, tall, shape, lift, angle, tilt);
					assert.deepEqual(project(0, 0), still.project(0, 0));
					for (const x of edge)
						for (const y of edge) {
							const p = project(x, y);
							assert.ok(p.x >= 10 && p.x <= width - 10, `x ${p.x} of ${width}`);
							assert.ok(p.y >= 9 && p.y <= tall - 9, `y ${p.y} of ${tall}`);
						}
				}
			}
});

test("a smaller angle turns the near side of a surface to the right", () => {
	// RotationHandle takes degrees off the angle for a drag to the right.
	const flat = { first: 0, second: 0, fourth: 0 };
	const near = (angle) => {
		const { project, depth } = projection(610, 305, flat, 0.18, angle, 30);
		// The point nearest the reader at 32 degrees.
		const x = Math.sin((32 * Math.PI) / 180),
			y = Math.cos((32 * Math.PI) / 180);
		assert.ok(depth(x, y) > 0.9);
		return project(x, y).x;
	};
	close(near(32), 305, 1e-6);
	assert.ok(near(22) > near(32));
});

test("the Rosenbrock numbers agree with the published start and the article", () => {
	const f = (x, y) => rosenbrock(x, y)[0] + rosenbrock(x, y)[1];
	// Rosenbrock's own starting point (1960), where the figure starts too.
	close(f(-1.2, 1), 24.2);
	assert.equal(f(1, 1), 0);
	for (const d of gradient(f, 1, 1)) close(d, 0, 1e-6);
	const [a, b, c] = hessian(f, 1, 1, 1e-4);
	close(a, 802, 1e-2);
	close(b, -400, 1e-2);
	close(c, 200, 1e-2);
	assert.match(post, /802 & -400\\\\-400 & 200/);
	const middle = (802 + 200) / 2,
		off = Math.sqrt(middle ** 2 - (802 * 200 - 400 ** 2));
	close(middle, 501);
	close(off ** 2, 250601, 1e-6);
	assert.ok(
		post.includes(
			`\\approx ${(middle + off).toFixed(3)},\\ ${(middle - off).toFixed(3)}`,
		),
	);
	// The slider's own positions: only one of them gives zero.
	const zeros = [];
	for (const x of range(-1.5, 1.5, 0.01)) {
		for (const y of range(-0.4, 2.4, 0.01))
			if (f(x, y) === 0) zeros.push([x, y]);
		assert.equal(rosenbrock(x, x * x)[1], 0);
		// A positive value never shows as 0.0000.
		if (x !== 1) assert.ok(f(x, x * x) > 0.00005);
	}
	assert.deepEqual(zeros, [[1, 1]]);
});

test("every point of a drawn contour is on its level", () => {
	for (const level of [480, 30, 3, 1, 0.05]) {
		const points = contour(level, -1.7, 1.7);
		for (const { x, y } of points) {
			const [first, second] = rosenbrock(x, y);
			close((first + second) / level, 1, 1e-7);
			assert.ok(x > -1.7 - 1e-9 && x < 1.7 + 1e-9);
		}
	}
});

test("rounded numbers say so", () => {
	assert.equal(about(0.8, 4), "=0.8000");
	assert.equal(about(valleys(1, false), 4), "=0.8000");
	assert.equal(about(slope(135), 2), "\\approx -1.41");
	assert.equal(about(slope(90), 2), "=0.00");
	assert.equal(about(rosenbrock(-1.2, 1), 4), "=4.8400+19.3600");
	assert.equal(about([4.84, 1 / 3], 4), "\\approx 4.8400+0.3333");
});
