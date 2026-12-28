// All vectors and columns use the edge order in the article.
export const edges = ["AB", "AD", "BC", "BD", "BE", "BF", "CF", "DE", "EF"];
export const costs = [2, 5, 5, 2, 7, 9, 2, 4, 3];
export const balances = [10, 1, -2, -3, 4, -10];
export const nodes = "ABCDEF".split("");
export const incidence = nodes.map((n) =>
	edges.map(([a, b]) => Number(a === n) - Number(b === n)),
);
export const totalCost = (flows: number[]) =>
	flows.reduce((s, n, i) => s + n * costs[i], 0);
// C keeps two. The remaining five units at B go via C or directly to F.
export const flowAt = (via: number, direct = 5 - via) => [
	6,
	4,
	2 + via,
	0,
	0,
	direct,
	via,
	1,
	5,
];
export function upgrade(capacity: number) {
	const flows = flowAt(Math.min(5, capacity - 2));
	const shipping = totalCost(flows);
	const paid = capacity - 6;
	return { flows, shipping, paid, total: shipping + paid };
}
export const splitCost = (price: number, t: number) =>
	89 + price * (1 - t) + 9 * t;
export function intersection(value: number) {
	const y = (-value - 6) / 3;
	return { x: 1.5 - y / 2, y, valid: y >= 0 && y <= 1 };
}
