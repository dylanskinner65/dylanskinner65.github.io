// Feature values are 1..18 in order. Only the responses are synthetic.
export const observed = [
	1.4, 2.5, 2, 3.1, 4.6, 6.3, 7.2, 8.9, 8.1, 7.6, 6.6, 4.7, 3.3, 2.4, 3.7, 5.6,
	6.8, 7.6,
];
const sum = (values: number[]) => values.reduce((s, x) => s + x, 0);
const mean = (values: number[]) => sum(values) / values.length;

// Return each point's leaf mean. At most two splits along a path,
// with at least two observations per leaf.
export function fitTree(values: number[], depth = 2): number[] {
	let best = 0,
		split = 0;
	if (depth > 0) {
		for (let i = 2; i <= values.length - 2; i++) {
			const left = values.slice(0, i),
				right = values.slice(i);
			const gain =
				((left.length * right.length) / values.length) *
				(mean(left) - mean(right)) ** 2;
			if (gain > best) {
				best = gain;
				split = i;
			}
		}
	}
	return split === 0
		? values.map(() => mean(values))
		: [
				...fitTree(values.slice(0, split), depth - 1),
				...fitTree(values.slice(split), depth - 1),
			];
}

export const lastRound = 20;
export function train(rate: number) {
	let fit = observed.map(() => mean(observed));
	return Array.from({ length: lastRound + 1 }, () => {
		const residuals = observed.map((y, i) => y - fit[i]);
		const correction = fitTree(residuals);
		const round = {
			fit,
			residuals,
			correction,
			mse: mean(residuals.map((r) => r * r)),
		};
		fit = fit.map((v, i) => v + rate * correction[i]);
		return round;
	});
}
export const rates = [0.1, 0.3, 0.6, 1] as const;
export const baseline = 0.6;

export const samples = [
	[1, 2],
	[2, 4],
	[3, 1],
	[4, 3],
	[2, 7],
	[4, 6],
	[7, 2],
	[6, 7],
	[8, 5],
	[9, 8],
	[6, 4],
	[7, 9],
	[9, 3],
	[5, 8],
	[3, 9],
	[8, 1],
].map(([x, y]) => ({ x, y, positive: (x >= 5 && y >= 3) || y >= 8 }));

function stump(
	weights: number[],
	axis: "x" | "y",
	cut: number,
	positiveAbove: boolean,
) {
	const missed = samples.map(
		(sample) => (sample[axis] > cut === positiveAbove) !== sample.positive,
	);
	const error = sum(weights.filter((_, i) => missed[i]));
	return { axis, cut, positiveAbove, missed, error, weights };
}

export function trainAdaBoost() {
	let weights = samples.map(() => 1 / samples.length);
	const rounds = [];
	for (let i = 0; i < 6; i++) {
		let best = stump(weights, "x", 1.5, true);
		for (const axis of ["x", "y"] as const) {
			for (let cut = 1.5; cut < 9; cut++) {
				for (const positive of [true, false]) {
					const candidate = stump(weights, axis, cut, positive);
					if (candidate.error < best.error) best = candidate;
				}
			}
		}
		if (best.error <= 0 || best.error >= 0.5) break;
		rounds.push(best);
		// Equivalent to multiplying by exp(-beta * y * h) and normalizing.
		weights = weights.map(
			(weight, j) =>
				(0.5 * weight) / (best.missed[j] ? best.error : 1 - best.error),
		);
	}
	return rounds;
}

// Recorded outputs of gradient-boosting.ipynb, means per fit over seven runs.
export const testSize = 80;
export const results = [
	{ name: "Random forest", correct: 73, seconds: 1.36 },
	{ name: "Gradient boosting", correct: 43, seconds: 636 },
] as const;
