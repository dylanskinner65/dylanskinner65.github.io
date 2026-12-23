import {
	classify,
	type Feature,
	noChestPain,
	type Patient,
	patients,
	split,
} from "@/registry/tree/model";

export type XY = readonly [x: number, y: number];
/** x is the centre and y the top edge. */
export type Box = { x: number; y: number; w: number; h: number };
export type Line = { from: XY; to: XY };
/** A patient's whole path: into each question at the top, out at the bottom. */
export type Strand = { id: number; lines: Line[] };

export const bottom = (box: Box) => box.y + box.h;
const f = (n: number) => +n.toFixed(2);
const bend = ([x1, y1]: XY, [x2, y2]: XY) => {
	const k = (y2 - y1) * 0.55;
	return `C${f(x1)} ${f(y1 + k)} ${f(x2)} ${f(y2 - k)} ${f(x2)} ${f(y2)}`;
};
export const curve = ({ from, to }: Line) =>
	`M${f(from[0])} ${f(from[1])}${bend(from, to)}`;
/** Join a path's lines, straight through any question in between. */
export const route = (lines: Line[]) =>
	lines
		.map(
			({ from, to }, i) =>
				`${i ? "L" : "M"}${f(from[0])} ${f(from[1])}${bend(from, to)}`,
		)
		.join("");

const rank = (group: readonly Patient[], id: number) =>
	group.findIndex((p) => p.id === id) - (group.length - 1) / 2;

/** One question. Every patient enters it, then leaves for a Yes or No group. */
export function splitLayout(
	width: number,
	rows: readonly Patient[],
	feature: Feature,
	top: number,
) {
	const small = width < 500;
	const r = small ? 12 : 15;
	const gap = Math.min(small ? 36 : 48, width / 8.7);
	const end = top + (small ? 143 : 179);
	const cx = width / 2;
	const w = small ? 136 : 170;
	const node: Box = { x: cx, y: (top + end) / 2 - 25, w, h: 42 };
	const groupX = [-1, 1].map((s) => cx + s * Math.min(width * 0.25, 201));
	const { groups } = split(rows, feature);
	const tokens = rows.map((patient, i) => {
		const k = patient.values[feature] ? 0 : 1;
		const at = i - (rows.length - 1) / 2;
		const place = rank(groups[k], patient.id);
		const start: XY = [cx + at * gap, top];
		const home: XY = [groupX[k] + place * gap, end];
		const lines: Line[] = [
			{
				from: [start[0], top + r],
				to: [cx + (at * (w - 36)) / 5, node.y],
			},
			{
				from: [
					cx + (k ? 1 : -1) * w * 0.26 + place * (small ? 13 : 16),
					bottom(node),
				],
				to: [home[0], end - r],
			},
		];
		return { id: patient.id, patient, start, home, lines };
	});
	return { r, gap, node, groupX, groups, tokens, end, height: end + 63 };
}

/** Chest pain, then a second question for the patients who answered No. */
export function subtreeLayout(width: number, feature: Feature) {
	const r = 12;
	const gap = Math.min(36, width / 8.7);
	const cx = width / 2;
	const start = 17;
	const root: Box = { x: cx, y: 51, w: 126, h: 36 };
	const second: Box = { x: width * 0.67, y: 137, w: 116, h: 36 };
	const leafX = Math.max(46, width * 0.16);
	const leafY = 158;
	const end = 224;
	const groupX = [-1, 1].map((s) => second.x + s * width * 0.21);
	const pain = split(patients, 0).groups[0];
	const { groups } = split(noChestPain, feature);
	const tokens = patients.map((patient, i) => {
		const at = i - 2.5;
		const top: XY = [cx + at * gap, start];
		const enter: Line = {
			from: [top[0], start + r],
			to: [cx + at * 18, root.y],
		};
		if (patient.values[0]) {
			const place = rank(pain, patient.id);
			const home: XY = [leafX + place * 30, leafY];
			const lines: Line[] = [
				enter,
				{
					from: [cx - 34 + place * 12, bottom(root)],
					to: [home[0], leafY - r],
				},
			];
			return { id: patient.id, patient, start: top, home, lines };
		}
		const k = patient.values[feature] ? 0 : 1;
		const through = rank(noChestPain, patient.id);
		const place = rank(groups[k], patient.id);
		const home: XY = [groupX[k] + place * 30, end];
		const lines: Line[] = [
			enter,
			{
				from: [cx + 34 + through * 12, bottom(root)],
				to: [second.x + through * 18, second.y],
			},
			{
				from: [second.x + (k ? 32 : -32) + place * 12, bottom(second)],
				to: [home[0], end - r],
			},
		];
		return { id: patient.id, patient, start: top, home, lines };
	});
	return {
		r,
		root,
		second,
		leafX,
		leafY,
		groupX,
		groups,
		pain,
		tokens,
		end,
		height: end + 57,
	};
}

/** The tree itself: questions, branches and leaves. */
export function treeLayout(width: number, full: boolean, token: boolean) {
	// Two full-size leaves need this much room beside each other.
	const small = width < 540;
	const cx = width / 2;
	const w = small ? 116 : 150;
	const start: XY = [cx, 18];
	const root: Box = { x: cx, y: token ? 54 : 1, w, h: 42 };
	const row1 = bottom(root) + 50;
	const leafW = small ? 122 : 148;
	const leafH = 66;
	const leaf = (x: number, y: number, wide = leafW): Box => ({
		x,
		y,
		w: wide,
		h: leafH,
	});
	const offset = leafW / 2 + (small ? 10 : 34);
	let second: Box | undefined;
	let leaves: Box[];
	if (full) {
		const first = small ? 110 : leafW;
		const right = small ? width - 62 : width * 0.86;
		const left = small ? right - 130 : width * 0.54;
		// Centre the second question over its leaves, clear of the first leaf.
		const x = Math.max((left + right) / 2, first + 13 + w / 2);
		second = { x, y: row1, w, h: 42 };
		const row2 = bottom(second) + 62;
		leaves = [
			leaf(small ? first / 2 + 1 : width * 0.21, row1, first),
			leaf(left, row2),
			leaf(right, row2),
		];
	} else leaves = [leaf(cx - offset, row1), leaf(cx + offset, row1)];
	const branch = (from: Box, no: boolean, to: Box): Line => ({
		from: [from.x + (no ? 1 : -1) * from.w * 0.27, bottom(from)],
		to: [to.x, to.y],
	});
	const branches = second
		? [
				branch(root, false, leaves[0]),
				branch(root, true, second),
				branch(second, false, leaves[1]),
				branch(second, true, leaves[2]),
			]
		: [branch(root, false, leaves[0]), branch(root, true, leaves[1])];
	const enter: Line = { from: [cx, start[1] + 13], to: [cx, root.y] };
	return {
		small,
		start,
		root,
		second,
		leaves,
		branches,
		enter,
		height: bottom(leaves[leaves.length - 1]) + 2,
	};
}
export type TreeLayout = ReturnType<typeof treeLayout>;

/** The branches a patient follows in the full tree, as indices. */
export function tracePath(patient: Patient) {
	const { leaf } = classify(patient);
	return leaf === 0 ? [0] : leaf === 1 ? [1, 2] : [1, 3];
}

/** Sort patients into two trays. `strip` shows all six in a row. */
export function sortLayout(
	width: number,
	count: number,
	strip: boolean,
	fresh: number | null,
) {
	const small = width < 500;
	const cx = width / 2;
	const r = strip ? (small ? 13 : 14) : 12;
	const node: Box = {
		x: cx,
		y: r * 2 + 5 + (strip ? 34 : 18),
		w: strip ? (small ? 138 : 164) : 126,
		h: strip ? 44 : 36,
	};
	const startY = r + 5;
	const gap = Math.min(56, (width - 32) / 5.4);
	const startX = (id: number) => (strip ? cx + (id - 3.5) * gap : cx);
	const between = strip ? (small ? 10 : 28) : 0;
	const trayW = strip
		? Math.min(360, (width - between) / 2)
		: Math.min(170, width / 2);
	const inline = strip && trayW >= 290;
	const trayY = bottom(node) + (strip ? 34 : 24);
	const rowH = inline ? 42 : 62;
	const head = 36;
	const height = strip ? trayY + head + rowH * 2 + 4 : trayY + 80;
	const trayX = [
		cx - between / 2 - trayW / 2,
		cx + between / 2 + trayW / 2,
	] as const;
	const sorted = patients.slice(0, count);
	const { groups } = split(sorted, 0);
	const exits = [cx - node.w * 0.27, cx + node.w * 0.27] as const;
	const home = (patient: Patient): XY => {
		const k = patient.values[0] ? 0 : 1;
		if (!strip)
			return [trayX[k] + rank(groups[k], patient.id) * 34, trayY + 38];
		const j = patient.attack ? 0 : 1;
		const place = groups[k]
			.filter((p) => p.attack === patient.attack)
			.findIndex((p) => p.id === patient.id);
		const left = trayX[k] - trayW / 2;
		const y = trayY + head + j * rowH;
		return inline
			? [left + 162 + place * 40, y + rowH / 2]
			: [left + 27 + place * 38, y + 41];
	};
	const enter = (id: number, x: number): Line => ({
		from: [startX(id), startY + r + (fresh === null ? 0 : 4)],
		to: [x, node.y],
	});
	/** The lit path when one patient is sorted. */
	const single = (patient: Patient): Strand => {
		const k = patient.values[0] ? 0 : 1;
		return {
			id: patient.id,
			lines: [
				enter(patient.id, cx),
				{ from: [exits[k], bottom(node)], to: [trayX[k], trayY] },
			],
		};
	};
	/** Every path at once, spread out so each one can be followed. */
	const strands: Strand[] = sorted.map((patient) => {
		const k = patient.values[0] ? 0 : 1;
		const place = rank(groups[k], patient.id);
		return {
			id: patient.id,
			lines: [
				enter(patient.id, cx + ((patient.id - 3.5) * (node.w - 36)) / 5),
				{
					from: [exits[k] + place * 14, bottom(node)],
					to: [trayX[k] + place * 26, trayY],
				},
			],
		};
	});
	return {
		small,
		r,
		node,
		gap,
		startX,
		startY,
		trayX,
		trayY,
		trayW,
		rowH,
		head,
		inline,
		groups,
		exits,
		home,
		single,
		strands,
		height,
	};
}
