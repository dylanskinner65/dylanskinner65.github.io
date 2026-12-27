// Generated from the UCI Auto MPG data by scripts/auto_mpg.py.
import data from "@/registry/selection/auto-mpg.json";
import { fmt } from "@/registry/visualization/format";
import { clamp } from "@/registry/visualization/scale";

export const { fits, actual, predictions, knots } = data;
export const names = [
	"Cylinders",
	"Displacement",
	"Horsepower",
	"Weight",
	"Acceleration",
	"Model year",
	"Europe",
	"US",
];

const mean = (values: number[]) =>
	values.reduce((sum, n) => sum + n, 0) / values.length;
export const cars = data.cars.map(([weight, hp, year, mpg, origin], id) => ({
	id,
	values: [weight, hp, 1900 + year],
	mpg,
	origin: origin - 1,
}));

export const predictors = [
	{
		label: "Weight",
		title: "Weight (lb)",
		domain: [1400, 5400],
		ticks: [2000, 3000, 4000, 5000],
	},
	{
		label: "Horsepower",
		title: "Horsepower",
		domain: [35, 240],
		ticks: [50, 100, 150, 200],
	},
	{
		label: "Model year",
		title: "Model year",
		domain: [1969, 1983],
		ticks: [1970, 1974, 1978, 1982],
	},
] as const;

export const regressions = predictors.map((_, column) => {
	const values = cars.map((car) => car.values[column]);
	const center = mean(values),
		mileage = mean(cars.map((car) => car.mpg));
	const covariance = mean(
		cars.map((car) => (car.values[column] - center) * (car.mpg - mileage)),
	);
	const variance = mean(values.map((v) => (v - center) ** 2));
	const slope = covariance / variance;
	return {
		center,
		mileage,
		slope,
		min: Math.min(...values),
		max: Math.max(...values),
		correlation:
			covariance /
			Math.sqrt(variance * mean(cars.map((car) => (car.mpg - mileage) ** 2))),
		predict: (x: number) => mileage + slope * (x - center),
	};
});

// LARS knots run from strongest penalty to zero. Interpolate linearly in
// alpha, even though the display compresses the long tail of the path.
export const project = (alpha: number) => Math.log10(1 + 100 * alpha);
export const maxPenalty = knots[0].alpha;
export const selectedPenalty = knots[data.best].alpha;
export const end = project(maxPenalty);
export function slopesAt(alpha: number) {
	const next = knots.findIndex((k) => k.alpha <= alpha);
	if (next < 0) return knots[knots.length - 1].slopes;
	const low = knots[next];
	if (!next || alpha === low.alpha) return low.slopes;
	const high = knots[next - 1];
	const frac = (alpha - low.alpha) / (high.alpha - low.alpha);
	return low.slopes.map((v, i) => v + frac * (high.slopes[i] - v));
}

// Include every knot so the slider and pointer can both reach the exact
// BIC minimum and every point at which a coefficient enters or leaves.
export const penalties = [
	...new Set([
		...knots.map((k) => k.alpha),
		...Array.from(
			{ length: 399 },
			(_, i) => (10 ** ((end * (i + 1)) / 400) - 1) / 100,
		),
	]),
].sort((a, b) => a - b);
export const selectedIndex = penalties.indexOf(selectedPenalty);
// Shorter labels would hide changes at closely spaced knots below 1.
export const formatPenalty = (alpha: number) =>
	alpha === 0 ? "0" : fmt(alpha, alpha < 1 ? 6 : alpha < 10 ? 2 : 1);
export const path = penalties.map((alpha) => ({
	position: project(alpha),
	slopes: slopesAt(alpha),
}));
export function nearestIndex(position: number) {
	const x = clamp(position, 0, end);
	const right = path.findIndex((point) => point.position >= x);
	if (right <= 0) return 0;
	return x - path[right - 1].position < path[right].position - x
		? right - 1
		: right;
}

export const scores = predictions.map((values) =>
	mean(values.map((v, j) => (v - actual[j]) ** 2)),
);
export const counts = [
	names.length,
	data.stepwise.length,
	knots[data.best].slopes.filter(Boolean).length,
];
