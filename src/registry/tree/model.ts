// The article's dataset. Patient 7 is the new patient, so has no outcome yet.
export const features = ["Chest pain", "Male", "Smokes", "Exercises"] as const;
export type Feature = 0 | 1 | 2 | 3;
export type Patient = {
	id: number;
	values: readonly [boolean, boolean, boolean, boolean];
	attack: boolean | null;
};
const row = (id: number, bits: string, attack: boolean | null): Patient => ({
	id,
	values: [bits[0] === "1", bits[1] === "1", bits[2] === "1", bits[3] === "1"],
	attack,
});
export const patients: readonly Patient[] = [
	row(1, "1101", true),
	row(2, "1110", true),
	row(3, "0010", true),
	row(4, "0101", false),
	row(5, "1011", true),
	row(6, "0111", false),
];
export const newPatient = row(7, "0000", null);
export const noChestPain = patients.filter((p) => !p.values[0]);

export const yes = (value: boolean) => (value ? "Yes" : "No");
export const outcome = (value: boolean) =>
	value ? "Heart attack" : "No heart attack";
export const attacks = (group: readonly Patient[]) =>
	group.filter((p) => p.attack).length;
export const names = (group: readonly Patient[]) =>
	group.map((p) => p.id).join(", ");

/** Alt text for a Yes and a No group. Keeps patient IDs apart from counts. */
export const describeGroups = (
	groups: readonly (readonly Patient[])[],
	place: string,
) =>
	groups
		.map((group, k) => {
			const name = `${yes(!k)} ${place}`;
			if (!group.length) return `${name}: no patients.`;
			const sick = attacks(group);
			return `${name}: patient ${group.length === 1 ? "ID" : "IDs"} ${names(group)}. With a heart attack, ${sick}. Without, ${group.length - sick}.`;
		})
		.join(" ");

export function gini(group: readonly Patient[]) {
	if (!group.length) return 0;
	const p = attacks(group) / group.length;
	return 1 - p ** 2 - (1 - p) ** 2;
}

/** Yes group first, then No. The cost weights each group by its size. */
export function split(rows: readonly Patient[], feature: Feature) {
	const groups = [
		rows.filter((p) => p.values[feature]),
		rows.filter((p) => !p.values[feature]),
	] as const;
	const impurity = [gini(groups[0]), gini(groups[1])] as const;
	const cost =
		(groups[0].length * impurity[0] + groups[1].length * impurity[1]) /
		rows.length;
	return { groups, impurity, cost };
}

/** The final tree in the article: Chest pain, then Exercises. */
export function classify({ values }: Pick<Patient, "values">) {
	if (values[0]) return { leaf: 0, attack: true } as const;
	return values[3]
		? ({ leaf: 1, attack: false } as const)
		: ({ leaf: 2, attack: true } as const);
}

// The overfitting figure uses synthetic data, fixed by a seeded generator.
export type Example = { x: number; y: number; a: boolean };
export type Node =
	| { leaf: true; a: boolean }
	| { leaf: false; key: "x" | "y"; cut: number; low: Node; high: Node };

export function generator(seed: number) {
	let state = seed;
	return () => {
		state = (Math.imul(1664525, state) + 1013904223) >>> 0;
		return state / 2 ** 32;
	};
}
const random = generator(84);
function sample(n: number): Example[] {
	return Array.from({ length: n }, () => {
		const x = 0.025 + 0.95 * random();
		const y = 0.04 + 0.92 * random();
		const a = y > 0.48 + 0.24 * Math.sin(6 * x + 0.25);
		// One label in ten is flipped, so a perfect training score is a warning.
		return { x, y, a: random() < 0.1 ? !a : a };
	});
}
export const training = sample(90);
export const testing = sample(160);

// Gini impurity times the number of examples.
const loss = (a: number, n: number) => (2 * a * (n - a)) / n;

/** Greedy CART: take the cut with the lowest weighted Gini, then recurse. */
export function grow(rows: Example[], depth: number, minLeaf: number): Node {
	const n = rows.length;
	const total = rows.filter((r) => r.a).length;
	let best = loss(total, n);
	let choice: { key: "x" | "y"; cut: number } | undefined;
	if (depth > 0 && best > 0) {
		for (const key of ["x", "y"] as const) {
			const sorted = [...rows].sort((a, b) => a[key] - b[key]);
			let left = 0;
			for (let i = 1; i < n; i++) {
				if (sorted[i - 1].a) left++;
				if (i < minLeaf || n - i < minLeaf) continue;
				const score = loss(left, i) + loss(total - left, n - i);
				if (score < best - 1e-10) {
					best = score;
					choice = { key, cut: (sorted[i - 1][key] + sorted[i][key]) / 2 };
				}
			}
		}
	}
	if (!choice) return { leaf: true, a: total > n / 2 };
	const { key, cut } = choice;
	return {
		leaf: false,
		key,
		cut,
		low: grow(
			rows.filter((r) => r[key] < cut),
			depth - 1,
			minLeaf,
		),
		high: grow(
			rows.filter((r) => r[key] >= cut),
			depth - 1,
			minLeaf,
		),
	};
}

export function predict(tree: Node, row: Example) {
	let node = tree;
	while (!node.leaf) node = row[node.key] < node.cut ? node.low : node.high;
	return node.a;
}
export const accuracy = (tree: Node, rows: Example[]) =>
	rows.filter((r) => predict(tree, r) === r.a).length / rows.length;

export type Region = {
	left: number;
	right: number;
	bottom: number;
	top: number;
	a: boolean;
};
/** One rectangle per leaf. Together they tile the unit square. */
export function regions(
	node: Node,
	left = 0,
	right = 1,
	bottom = 0,
	top = 1,
): Region[] {
	if (node.leaf) return [{ left, right, bottom, top, a: node.a }];
	const { key, cut, low, high } = node;
	return key === "x"
		? [
				...regions(low, left, cut, bottom, top),
				...regions(high, cut, right, bottom, top),
			]
		: [
				...regions(low, left, right, bottom, cut),
				...regions(high, left, right, cut, top),
			];
}
