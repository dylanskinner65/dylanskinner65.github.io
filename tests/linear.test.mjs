import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { runnerImport } from "vite";

const load = async (file) => {
	const options = { resolve: { alias: { "@": resolve("src") } } };
	return (await runnerImport(`./src/registry/linear/${file}`, options)).module;
};
const m = await load("model.ts");
const { FitCaption } = await load("fit.tsx");
const { PathCaption } = await load("paths.tsx");
/** The text a caption shows, without the copy KaTeX keeps for speech. */
const read = (caption, props) =>
	renderToStaticMarkup(createElement(caption, props))
		.replace(/<math[\s\S]*?<\/math>/g, "")
		.replace(/<[^>]+>/g, "");
const close = (actual, expected, within = 1e-10) =>
	assert.ok(Math.abs(actual - expected) <= within, `${actual} vs ${expected}`);

/** np.random.seed(seed); np.random.uniform(low, high, n), without NumPy. */
function uniform(seed, low, high, n) {
	const mt = new Uint32Array(624);
	mt[0] = seed;
	for (let i = 1; i < 624; i++) {
		const s = mt[i - 1] ^ (mt[i - 1] >>> 30);
		mt[i] = Math.imul(1812433253, s) + i;
	}
	let at = 624;
	function word() {
		if (at === 624) {
			for (let k = 0; k < 624; k++) {
				const v = (mt[k] & 0x80000000) | (mt[(k + 1) % 624] & 0x7fffffff);
				mt[k] = mt[(k + 397) % 624] ^ (v >>> 1) ^ (v & 1 ? 0x9908b0df : 0);
			}
			at = 0;
		}
		let v = mt[at++];
		v ^= v >>> 11;
		v ^= (v << 7) & 0x9d2c5680;
		v ^= (v << 15) & 0xefc60000;
		return (v ^ (v >>> 18)) >>> 0;
	}
	return Array.from({ length: n }, () => {
		const a = word() >>> 5,
			b = word() >>> 6;
		return low + (high - low) * ((a * 67108864 + b) / 9007199254740992);
	});
}

test("the sample is the one the article's Python generates with seed 100", () => {
	assert.equal(m.sample.length, 50);
	assert.equal(m.sample[49].x, 10);
	uniform(100, -5, 3, 50).forEach((noise, i) => {
		const { x, y } = m.sample[i];
		close(y, 2 + 3 * x + noise, 1e-13);
	});
});

test("both solvers reproduce NumPy's fit", () => {
	// From np.linalg.solve and np.linalg.svd on the article's data.
	for (const fit of [m.ols, m.svd]) {
		close(fit.intercept, 0.4805701249516);
		close(fit.slope, 3.0478122348699);
		close(m.rss(fit), 309.3400988908);
	}
});

test("the least-squares fit is the minimum and its residuals sum to zero", () => {
	const best = m.rss(m.ols);
	const e = m.residuals(m.ols);
	close(
		e.reduce((s, v) => s + v),
		0,
		1e-11,
	);
	close(
		e.reduce((s, v, i) => s + v * m.sample[i].x, 0),
		0,
		1e-10,
	);
	for (const [da, db] of [
		[0.01, 0],
		[-0.01, 0],
		[0, 0.001],
		[0, -0.001],
	])
		assert.ok(
			m.rss({ intercept: m.ols.intercept + da, slope: m.ols.slope + db }) >
				best,
		);
	close(m.rss({ intercept: 4, slope: 2.25 }), 596.4028317508);
});

test("following the hint always lowers the residual sum of squares", () => {
	for (let a = -5; a <= 6; a += 0.5)
		for (let b = 1.3; b <= 3.5; b += 0.1) {
			const line = { intercept: a, slope: b };
			const { end, way } = m.hint(line);
			const by = way === "up" ? 1e-4 : -1e-4;
			const moved =
				end === "left"
					? { intercept: a + by, slope: b - by / 10 }
					: { intercept: a, slope: b + by / 10 };
			assert.ok(m.rss(moved) < m.rss(line), `${a}, ${b}: ${end} ${way}`);
		}
});

test("SVD drops the zero singular value and splits duplicate columns equally", () => {
	const { beta, rank } = m.duplicate;
	assert.equal(rank, 2);
	close(beta[0], m.ols.intercept);
	close(beta[1], m.ols.slope / 2);
	close(beta[2], m.ols.slope / 2);
	for (const share of [0, 0.2, 0.49, 0.51, 1]) {
		const other = [
			m.ols.intercept,
			share * m.ols.slope,
			(1 - share) * m.ols.slope,
		];
		// The same line, but further from the origin.
		close(m.rssPair(other), m.rssPair(beta), 1e-9);
		assert.ok(m.norm(other) > m.norm(beta));
	}
	// A column of ones repeats the intercept, and a third column adds rank.
	const y = m.sample.map((p) => p.y);
	assert.equal(m.svdFit([y.map(() => 1)], y).rank, 1);
	const bent = m.svdFit(
		[1, 2].map((k) => m.sample.map((p) => p.x ** k)),
		y,
	);
	assert.equal(bent.rank, 3);
	// np.polyfit(X, y, 2)[::-1]
	[0.6209822651, 2.9618097991, 0.0086002436].forEach((v, i) => {
		close(bent.beta[i], v, 1e-8);
	});
});

const around = (method, t) =>
	Array.from({ length: 20001 }, (_, i) => {
		const turn = (i * Math.PI) / 10000;
		const [x, y] = [Math.cos(turn), Math.sin(turn)];
		const scale = t / m.size(method, [x, y]);
		return [x * scale, y * scale];
	});

test("Ridge and Lasso return the smallest loss inside each region", () => {
	for (const method of ["Ridge", "Lasso"])
		for (let k = 5; k <= 70; k++) {
			const t = k / 20;
			const { beta, lambda } = m.constrained(method, t);
			assert.ok(m.size(method, beta) <= t + 1e-9);
			const loss = m.excess(beta);
			if (m.size(method, m.center) <= t) {
				assert.deepEqual([...beta], [...m.center]);
				assert.equal(lambda, 0);
				continue;
			}
			const boundary = Math.min(...around(method, t).map(m.excess));
			assert.ok(loss <= boundary + 1e-9, `${method} ${t}`);
			close(loss, boundary, 1e-6);
			// The same coefficients minimize loss + λ·penalty.
			const penalized = ([a, b]) =>
				m.excess([a, b]) +
				lambda *
					(method === "Ridge" ? a * a + b * b : Math.abs(a) + Math.abs(b));
			assert.ok(lambda > 0);
			for (const [da, db] of [
				[1, 0],
				[-1, 0],
				[0, 1],
				[0, -1],
				[1, -1],
				[-1, 1],
			])
				assert.ok(
					penalized([beta[0] + da * 1e-3, beta[1] + db * 1e-3]) >=
						penalized(beta) - 1e-12,
					`${method} ${t} ${da} ${db}`,
				);
		}
});

test("Lasso sits exactly on the axis at small radii while Ridge never does", () => {
	for (const t of [0.25, 0.7, 1.05, 1.25]) {
		assert.deepEqual([...m.constrained("Lasso", t).beta], [t, 0]);
		assert.ok(m.constrained("Ridge", t).beta[1] > 0.03);
	}
	assert.ok(m.constrained("Lasso", 1.3).beta[1] > 0);
	const { beta } = m.constrained("Ridge", 1.05);
	assert.deepEqual(
		beta.map((v) => v.toFixed(2)),
		["1.02", "0.27"],
	);
});

test("contours hold the loss they are named for", () => {
	for (const level of [0.2, 1.4, 9])
		for (let k = 0; k < 12; k++)
			close(m.excess(m.contour(level, (k * Math.PI) / 6)), level);
});

test("each coefficient minimizes the article's objective", () => {
	for (const penalty of m.penalties)
		for (let k = 0; k <= 100; k++) {
			const lambda = k / 20;
			const { l1, l2 } = m.split(penalty, lambda);
			for (const b of m.coefficients) {
				const cost = (v) => (b - v) ** 2 + l2 * v * v + l1 * Math.abs(v);
				const at = m.shrink(b, penalty, lambda);
				for (const d of [-0.1, -1e-4, 1e-4, 0.1])
					assert.ok(cost(at + d) >= cost(at) - 1e-12);
				// The tie where a coefficient first reaches zero stays exact.
				const gone = Math.round(100 * l1) >= Math.round(200 * Math.abs(b));
				assert.equal(at === 0, gone, `${penalty} ${lambda} ${b}`);
			}
		}
});

test("only the fitted line is called the minimum", () => {
	const caption = (intercept, slope) =>
		read(FitCaption, { line: { intercept, slope } });
	const { intercept, slope } = m.ols;
	assert.match(caption(intercept, slope), /^That’s the minimum\./);
	// Both show as 309.34, but these are not the fitted line.
	for (const line of [
		[0.47, 3.05],
		[intercept + 1e-6, slope],
		[intercept, slope - 1e-6],
	]) {
		const text = caption(...line);
		assert.match(text, /^Almost the minimum\. Your RSS also rounds to/);
		assert.match(text, /309\.34.*exact value is slightly higher/);
	}
	// Shown as 309.35, so nothing claims that the two agree.
	assert.match(caption(0.48, 3.05), /How close.*0\.01.*above the minimum/);
	assert.doesNotMatch(caption(0.48, 3.05), /less than/);
	// RSS is 50d² above the minimum when only the intercept is d away.
	const near = caption(intercept + Math.sqrt(0.00495 / 50), slope);
	assert.match(near, /How close.*less than.*0\.01.*above the minimum/);
	assert.match(caption(4, 2.25), /287\.06/);
});

test("numbers in the new captions are typeset", () => {
	const tex = (caption, props) =>
		[
			...renderToStaticMarkup(createElement(caption, props)).matchAll(
				/<annotation[^>]*>([^<]*)/g,
			),
		].map(([, source]) => source);
	assert.deepEqual(
		tex(FitCaption, { line: { intercept: 0.47, slope: 3.05 } }),
		["309.34"],
	);
	assert.deepEqual(tex(PathCaption, { penalty: "Elastic Net", lambda: 4.2 }), [
		"\\lambda=4.20",
		...[3, 4, 5, 1, 2].map((i) => `\\beta_${i}`),
		"\\lambda=5",
	]);
});

test("a fit caption never disagrees with the readouts", () => {
	const least = m.rss(m.ols);
	for (let a = -500; a <= 600; a += a > 30 && a < 60 ? 1 : 10)
		for (let b = 130; b <= 350; b += b > 295 && b < 315 ? 1 : 10) {
			const line = { intercept: a / 100, slope: b / 100 };
			const text = read(FitCaption, { line });
			const same = m.rss(line).toFixed(2) === least.toFixed(2);
			assert.equal(text.startsWith("Almost"), same, `${a} ${b}`);
			assert.doesNotMatch(text, /That’s the minimum|\b0\.00\b/);
		}
});

test("the penalty hint appears only while another path can reach zero", () => {
	const hint = /Increase the penalty/;
	for (const penalty of ["Lasso", "Elastic Net"])
		for (let k = 1; k <= 100; k++) {
			const text = read(PathCaption, { penalty, lambda: k / 20 });
			const zeros = (lambda) =>
				m.coefficients.filter((b) => m.shrink(b, penalty, lambda) === 0).length;
			const more = zeros(5) > zeros(k / 20);
			assert.equal(hint.test(text), more, `${penalty} ${k / 20}: ${text}`);
		}
	const elastic = (lambda) =>
		read(PathCaption, { penalty: "Elastic Net", lambda });
	assert.match(elastic(4.15), hint);
	for (const lambda of [4.2, 5])
		assert.match(elastic(lambda), /are exactly zero\..* stay nonzero up to/);
});
