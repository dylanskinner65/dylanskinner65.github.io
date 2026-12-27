// The three columns in height_dataset, in stack() order.
export const heights = [
	[17.9, 12.2, 14.9, 13.8, 26.1, 15.4, 20.3, 16.9, 20.8, 14.8],
	[7, 6.9, 13.3, 11.1, 11, 16.5, 12.7, 12.4, 17.1, 9],
	[19.8, 20.3, 16.1, 17.9, 12.4, 12.5, 17.4, 19.9, 27.3, 14.4],
];
const sum = (xs: number[]) => xs.reduce((v, x) => v + x, 0);
const mean = (xs: number[]) => sum(xs) / xs.length;
export const means = heights.map(mean);
export const grand = mean(means); // ten trees in every group

// For F(2, 27) the survival function reduces to (1 + 2t/27)^(-27/2).
// Its negative derivative gives the density. The cutoff leaves 5% above it.
const tail = (t: number) => (1 + (2 * t) / 27) ** -13.5;
export const density = (t: number) => (1 + (2 * t) / 27) ** -14.5;
export const critical = 13.5 * (0.05 ** (-1 / 13.5) - 1);

export function stats(spread: number, gap: number) {
	const centers = means.map((m) => grand + gap * (m - grand));
	const groups = heights.map((group, j) =>
		group.map((v) => centers[j] + spread * (v - means[j])),
	);
	const between = 10 * sum(centers.map((m) => (m - grand) ** 2));
	const within = sum(
		groups.map((group, j) => sum(group.map((v) => (v - centers[j]) ** 2))),
	);
	const F = between / 2 / (within / 27);
	return { centers, groups, between, within, F, p: tail(F) };
}
