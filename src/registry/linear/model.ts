import y from "@/registry/linear/sample.json";

/** The article's sample: NumPy seed 100, y = 2 + 3x + Uniform(-5, 3). */
export const sample = y.map((y, i) => ({ x: (i * 10) / 49, y }));
export type Line = { intercept: number; slope: number };

export const predict = ({ intercept, slope }: Line, x: number) =>
	intercept + slope * x;
export const residuals = (line: Line) =>
	sample.map(({ x, y }) => y - predict(line, x));
const total = (values: number[]) => values.reduce((sum, v) => sum + v, 0);
export const rss = (line: Line) => total(residuals(line).map((e) => e * e));

/** Solves XᵀXβ = Xᵀy, which is two equations for a line. */
function normalEquations(): Line {
	const n = sample.length;
	const sx = total(sample.map((p) => p.x)),
		sy = total(sample.map((p) => p.y)),
		sxx = total(sample.map((p) => p.x * p.x)),
		sxy = total(sample.map((p) => p.x * p.y));
	const det = n * sxx - sx * sx;
	return {
		intercept: (sxx * sy - sx * sxy) / det,
		slope: (n * sxy - sx * sy) / det,
	};
}

const dot = (a: readonly number[], b: readonly number[]) =>
	total(a.map((v, i) => v * b[i]));

/**
 * SVD_OLS from the article. One-sided Jacobi rotates pairs of columns until
 * they are orthogonal, so `columns` becomes UΣ and `v` holds V. Singular values
 * that are numerically zero are dropped, which gives the smallest solution.
 */
export function svdFit(predictors: number[][], target: number[]) {
	const columns = [target.map(() => 1), ...predictors.map((c) => [...c])];
	const v = columns.map((_, i) => columns.map((_, j) => (i === j ? 1 : 0)));
	const eps = Number.EPSILON;
	for (let sweep = 0, turned = true; turned && sweep < 60; sweep++) {
		turned = false;
		for (let p = 0; p < columns.length; p++)
			for (let q = p + 1; q < columns.length; q++) {
				const a = dot(columns[p], columns[p]),
					b = dot(columns[q], columns[q]),
					c = dot(columns[p], columns[q]);
				if (Math.abs(c) <= eps * Math.sqrt(a * b)) continue;
				turned = true;
				const zeta = (b - a) / (2 * c);
				const t = (zeta < 0 ? -1 : 1) / (Math.abs(zeta) + Math.hypot(1, zeta));
				const cos = 1 / Math.hypot(1, t);
				for (const m of [columns, v]) {
					const [from, to] = [m[p], m[q]];
					m[p] = from.map((value, i) => cos * (value - t * to[i]));
					m[q] = to.map((value, i) => cos * (value + t * from[i]));
				}
			}
	}
	const s = columns.map((c) => Math.sqrt(dot(c, c)));
	const smallest = Math.max(target.length, s.length) * eps * Math.max(...s);
	const beta = s.map(() => 0);
	let rank = 0;
	s.forEach((value, k) => {
		if (value <= smallest) return;
		rank++;
		const weight = dot(columns[k], target) / value ** 2;
		beta.forEach((_, i) => {
			beta[i] += v[k][i] * weight;
		});
	});
	return { beta, rank };
}

export const ols = normalEquations();
const x = sample.map((p) => p.x),
	target = sample.map((p) => p.y);
const single = svdFit([x], target).beta;
export const svd: Line = { intercept: single[0], slope: single[1] };
/** The design matrix has the same predictor twice, so its rank is 2 of 3. */
export const duplicate = svdFit([x, x], target);

/** Rows of a fit with both copies of x. */
export const rssPair = ([b0, b1, b2]: number[]) =>
	total(sample.map(({ x, y }) => (y - b0 - b1 * x - b2 * x) ** 2));
export const norm = (beta: readonly number[]) => Math.sqrt(dot(beta, beta));

/**
 * The end of the line to move, with the other held still, and which way. The
 * end with the larger slope in RSS is the one that is further off.
 */
export function hint(line: Line) {
	const e = residuals(line);
	const left = total(e.map((v, i) => v * (1 - i / 49))),
		right = total(e.map((v, i) => (v * i) / 49));
	const useLeft = Math.abs(left) > Math.abs(right);
	return {
		end: useLeft ? "left" : "right",
		way: (useLeft ? left : right) > 0 ? "up" : "down",
	} as const;
}

/**
 * Two features for the geometry. The loss above its minimum is
 * (b1 - A)² + 2q(b1 - A)(b2 - D) + z(b2 - D)², centered at the OLS fit (A, D).
 */
export const center = [2.35, 0.82] as const;
const q = -0.38,
	z = 1.45;
const [A, D] = center;
/** Xᵀy/n, half of the downhill slope of the loss at zero. */
const pull = [A + q * D, q * A + z * D];
export type Pair = readonly [b1: number, b2: number];

export const excess = ([a, b]: Pair) =>
	(a - A) ** 2 + 2 * q * (a - A) * (b - D) + z * (b - D) ** 2;

export type Method = "Ridge" | "Lasso";
export const size = (method: Method, [a, b]: Pair) =>
	method === "Ridge" ? Math.hypot(a, b) : Math.abs(a) + Math.abs(b);

/** The point of the ellipse with this excess loss, at angle `turn`. */
export function contour(level: number, turn: number): Pair {
	const u = Math.sqrt(level) * Math.cos(turn),
		v = (Math.sqrt(level) * Math.sin(turn)) / Math.sqrt(z - q * q);
	return [A + u - q * v, D + v];
}

/** The smallest loss with size(β) ≤ t, and the penalty λ that also gives it. */
export function constrained(
	method: Method,
	t: number,
): { beta: Pair; lambda: number } {
	if (size(method, center) <= t) return { beta: center, lambda: 0 };
	if (method === "Lasso") {
		// Both coefficients stay nonnegative here, so only the edge between the
		// top and right corners can hold the answer. Clamping finds the corner.
		const b1 = Math.min(t, (pull[0] - pull[1] + (z - q) * t) / (1 - 2 * q + z));
		const beta: Pair = [b1, t - b1];
		return { beta, lambda: 2 * (pull[0] - beta[0] - q * beta[1]) };
	}
	// (XᵀX/n + λI)β = Xᵀy/n gets shorter as λ grows, so bisect for length t.
	const ridge = (lambda: number): Pair => {
		const det = (1 + lambda) * (z + lambda) - q * q;
		return [
			((z + lambda) * pull[0] - q * pull[1]) / det,
			((1 + lambda) * pull[1] - q * pull[0]) / det,
		];
	};
	let low = 0,
		high = 1000;
	for (let i = 0; i < 80; i++) {
		const middle = (low + high) / 2;
		if (Math.hypot(...ridge(middle)) > t) low = middle;
		else high = middle;
	}
	return { beta: ridge(high), lambda: high };
}

/** OLS coefficients of five centered, orthogonal features with XᵀX/n = I. */
export const coefficients = [2.25, -1.55, 1.05, -0.63, 0.29];
export const penalties = ["Ridge", "Lasso", "Elastic Net"] as const;
export type Penalty = (typeof penalties)[number];

/** Elastic Net gives half of the penalty to each norm. */
export const split = (penalty: Penalty, lambda: number) => ({
	l1: penalty === "Ridge" ? 0 : penalty === "Lasso" ? lambda : lambda / 2,
	l2: penalty === "Ridge" ? lambda : penalty === "Lasso" ? 0 : lambda / 2,
});

/** Minimizes (b - β)² + λ₂β² + λ₁|β|, one feature of the article's objective. */
export function shrink(b: number, penalty: Penalty, lambda: number) {
	const { l1, l2 } = split(penalty, lambda);
	const left = Math.abs(b) - l1 / 2;
	return left > 0 ? (Math.sign(b) * left) / (1 + l2) : 0;
}
