import {
	attacks,
	type Feature,
	generator,
	type Patient,
	patients,
	split,
} from "@/registry/tree/model";

type Candidate = { feature: Feature; cost: number };
export type TreeNode = {
	key: string;
	sample: Patient[];
	prediction: boolean;
	split?: { candidates: Candidate[]; children: TreeNode[] };
};

// Each example has five shallow trees with pure leaves, different root
// questions and at least one out-of-bag prediction for every patient.
export const seeds = [
	1612, 1670, 1645, 1625, 1657, 1661, 1662, 1636, 1672, 1695, 1696, 1697, 1698,
	1705, 1709, 1716, 1729, 1738, 1746, 1751, 1754, 1755, 1773, 1781, 1782, 1810,
];
export const treeNumbers = [1, 2, 3, 4, 5] as const;
const features: Feature[] = [0, 1, 2, 3];
export function forest(seed: number) {
	const random = generator(seed);
	function grow(sample: Patient[], key = ""): TreeNode {
		const positive = attacks(sample);
		const node: TreeNode = {
			key,
			sample,
			prediction: positive > sample.length / 2,
		};
		if (!positive || positive === sample.length || key.length === 2)
			return node;
		// Draw two eligible features without replacement at each split. A tie
		// keeps the first draw, just as the figure's explanation describes.
		const choices = features
			.map((feature) => ({
				feature,
				...split(sample, feature),
				order: random(),
			}))
			.filter((c) => c.groups.every((group) => group.length))
			.sort((a, b) => a.order - b.order)
			.slice(0, 2)
			.sort((a, b) => a.cost - b.cost);
		if (choices.length)
			node.split = {
				candidates: choices.map(({ feature, cost }) => ({ feature, cost })),
				children: choices[0].groups.map((group, i) => grow(group, key + i)),
			};
		return node;
	}
	return treeNumbers.map(() =>
		grow(patients.map(() => patients[Math.floor(random() * patients.length)])),
	);
}

export function route(tree: TreeNode, patient: Patient) {
	const path = [tree];
	let node = tree;
	while (node.split) {
		const { candidates, children } = node.split;
		node = children[patient.values[candidates[0].feature] ? 0 : 1];
		path.push(node);
	}
	return { path, prediction: node.prediction };
}

export function outOfBag(trees: TreeNode[], patient: Patient) {
	return trees.map((tree) =>
		tree.sample.some((p) => p.id === patient.id)
			? null
			: route(tree, patient).prediction,
	);
}

export function tally(votes: (boolean | null)[]) {
	const yes = votes.filter((v) => v === true).length;
	const no = votes.filter((v) => v === false).length;
	return { yes, no, result: yes === no ? null : yes > no };
}

// Breadth in a depth-two binary tree. The empty key is the root, then
// each 0 goes left (Yes) and each 1 goes right (No).
export function nodes(tree: TreeNode): TreeNode[] {
	return [tree, ...(tree.split?.children.flatMap(nodes) ?? [])];
}
export function center(node: TreeNode) {
	return ((Number.parseInt(node.key, 2) || 0) + 0.5) / 2 ** node.key.length;
}
