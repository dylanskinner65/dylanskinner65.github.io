import { features, type Patient, patients } from "@/registry/tree/model";

export const loss = (s: number) => 4 * Math.exp(-s) + 2 * Math.exp(s);
export function steps(s: number) {
	const slope = -4 * Math.exp(-s) + 2 * Math.exp(s);
	const value = loss(s);
	// For this loss the second derivative equals the function itself.
	return {
		gradient: s - 0.07 * slope,
		newton: s - slope / value,
		quadratic: (x: number) =>
			value + slope * (x - s) + (value * (x - s) ** 2) / 2,
	};
}

export function leaf(rows: readonly Patient[], lambda: number, second = false) {
	let F = 0,
		H = 0;
	for (const row of rows) {
		const y = row.attack ? 1 : -1;
		// The second round starts from the fixed first tree, even while
		// exploring different penalties on the proposed split.
		const score = second ? (row.values[0] ? 0.75 : -0.25) : 0;
		const h = Math.exp(-y * score);
		F -= y * h;
		H += h;
	}
	const d = H + lambda;
	return {
		rows,
		F,
		H,
		d,
		w: -F / d,
		benefit: F ** 2 / (2 * d),
		cost: (w: number) => F * w + (d * w * w) / 2,
	};
}
export type Leaf = ReturnType<typeof leaf>;

export function compareSplits(second: boolean, lambda: number, gamma: number) {
	const parent = leaf(patients, lambda, second);
	const splits = features.map((name, i) => {
		const yes = leaf(
			patients.filter((p) => p.values[i]),
			lambda,
			second,
		);
		const no = leaf(
			patients.filter((p) => !p.values[i]),
			lambda,
			second,
		);
		const gain = yes.benefit + no.benefit - parent.benefit - gamma;
		return { name, yes, no, parent, gain: Math.abs(gain) < 1e-12 ? 0 : gain };
	});
	const best = Math.max(...splits.map((s) => s.gain));
	const winners = splits
		.filter((s) => Math.abs(s.gain - best) < 1e-12)
		.map((s) => s.name);
	return { splits, best, winners };
}
export type Split = ReturnType<typeof compareSplits>["splits"][number];
