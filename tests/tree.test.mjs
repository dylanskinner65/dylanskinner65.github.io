import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { runnerImport } from "vite";

const load = async (path) =>
	(
		await runnerImport(path, {
			resolve: { alias: { "@": resolve("src") } },
		})
	).module;
const {
	accuracy,
	classify,
	describeGroups,
	features,
	gini,
	grow,
	newPatient,
	noChestPain,
	patients,
	predict,
	regions,
	split,
	testing,
	training,
} = await load("./src/registry/tree/model.ts");
const {
	bottom,
	sortLayout,
	splitLayout,
	subtreeLayout,
	tracePath,
	treeLayout,
} = await load("./src/registry/tree/layout.ts");

function close(actual, expected) {
	assert.ok(
		Math.abs(actual - expected) < 1e-12,
		`${actual} differs from ${expected}`,
	);
}
const ids = (group) => group.map((p) => p.id);
// 288px is the article column on a 320px phone.
const widths = [288, 358, 420, 499, 500, 539, 540, 727, 896];

test("the root split costs match the article", () => {
	const expected = [
		[0, 4 / 9, 2 / 9],
		[1 / 2, 0, 1 / 3],
		[3 / 8, 1 / 2, 5 / 12],
		[1 / 2, 0, 1 / 3],
	];
	features.forEach((_, k) => {
		const { impurity, cost } = split(patients, k);
		[...impurity, cost].forEach((v, i) => {
			close(v, expected[k][i]);
		});
	});
	assert.deepEqual(split(patients, 0).groups.map(ids), [
		[1, 2, 5],
		[3, 4, 6],
	]);
	assert.equal(gini([]), 0);
});

test("the second split is pure for Male and Exercises, and 1/3 for Smokes", () => {
	assert.deepEqual(ids(noChestPain), [3, 4, 6]);
	close(split(noChestPain, 1).cost, 0);
	close(split(noChestPain, 2).cost, 1 / 3);
	close(split(noChestPain, 3).cost, 0);
});

test("group descriptions keep patient IDs apart from counts", () => {
	assert.equal(
		describeGroups(split(patients, 0).groups, "branch"),
		"Yes branch: patient IDs 1, 2, 5. With a heart attack, 3. Without, 0. No branch: patient IDs 3, 4, 6. With a heart attack, 1. Without, 2.",
	);
	assert.equal(
		describeGroups([patients.slice(0, 1), []], "tray"),
		"Yes tray: patient ID 1. With a heart attack, 1. Without, 0. No tray: no patients.",
	);
});

test("the final tree classifies every patient, and patient 7 lands with patient 3", () => {
	for (const p of patients) assert.equal(classify(p).attack, p.attack);
	assert.deepEqual(classify(newPatient), classify(patients[2]));
	assert.equal(newPatient.attack, null);
	assert.deepEqual(tracePath(patients[0]), [0]);
	assert.deepEqual(tracePath(patients[3]), [1, 2]);
	assert.deepEqual(tracePath(newPatient), [1, 3]);
});

function enters([x, y], node) {
	assert.equal(y, node.y);
	assert.ok(Math.abs(x - node.x) < node.w / 2 - 8, `${x} misses the question`);
}
function leaves([x, y], node) {
	assert.equal(y, bottom(node));
	assert.ok(Math.abs(x - node.x) < node.w / 2 - 8, `${x} misses the question`);
}
const distinct = (points) =>
	assert.equal(new Set(points.map(([x]) => x.toFixed(3))).size, points.length);
function inside(width, [x], r) {
	assert.ok(x - r >= 0 && x + r <= width, `${x} is outside ${width}`);
}

test("each patient has their own path into and out of a question", () => {
	for (const width of widths) {
		for (const [rows, options] of [
			[patients, [0, 1, 2, 3]],
			[noChestPain, [1, 2, 3]],
		]) {
			for (const feature of options) {
				const { tokens, node, groupX, r } = splitLayout(
					width,
					rows,
					feature,
					14,
				);
				for (const { patient, lines, home, start } of tokens) {
					enters(lines[0].to, node);
					leaves(lines[1].from, node);
					assert.equal(lines[0].from[0], start[0]);
					assert.equal(lines[1].to[0], home[0]);
					// The path ends on the side that matches the answer.
					assert.equal(home[0] < width / 2, patient.values[feature]);
					inside(width, home, r);
				}
				distinct(tokens.map((t) => t.lines[0].to));
				distinct(tokens.map((t) => t.lines[1].from));
				distinct(tokens.map((t) => t.home));
				assert.ok(groupX[0] < groupX[1]);
			}
		}
	}
});

test("a second split carries only the No patients through both questions", () => {
	for (const width of [288, 358, 420]) {
		for (const feature of [1, 2, 3]) {
			const { tokens, root, second, r } = subtreeLayout(width, feature);
			for (const { patient, lines, home } of tokens) {
				enters(lines[0].to, root);
				leaves(lines[1].from, root);
				inside(width, home, r);
				if (patient.values[0]) {
					assert.equal(lines.length, 2);
					assert.ok(lines[1].from[0] < root.x);
				} else {
					assert.equal(lines.length, 3);
					assert.ok(lines[1].from[0] > root.x);
					enters(lines[1].to, second);
					leaves(lines[2].from, second);
					assert.equal(home[0] < second.x, patient.values[feature]);
				}
			}
			distinct(tokens.map((t) => t.lines[1].from));
			distinct(tokens.map((t) => t.home));
		}
	}
});

test("the sorting trays follow chest pain at every step and width", () => {
	for (const width of widths) {
		for (let count = 0; count <= 6; count++) {
			const layout = sortLayout(width, count, true, count || null);
			const { node, trayX, trayW, trayY, groups } = layout;
			assert.equal(groups[0].length + groups[1].length, count);
			for (const p of patients.slice(0, count)) {
				const k = p.values[0] ? 0 : 1;
				const [x, y] = layout.home(p);
				assert.ok(Math.abs(x - trayX[k]) + layout.r < trayW / 2);
				assert.ok(y > trayY && y + layout.r < layout.height);
			}
			for (const { lines } of [
				...layout.strands,
				...(count ? [layout.single(patients[count - 1])] : []),
			]) {
				enters(lines[0].to, node);
				leaves(lines[1].from, node);
				assert.equal(lines[1].to[1], trayY);
			}
		}
	}
});

test("tree questions and leaves fit side by side at every width", () => {
	const overlap = (a, b) =>
		Math.abs(a.x - b.x) < (a.w + b.w) / 2 && a.y < bottom(b) && b.y < bottom(a);
	for (const width of widths) {
		for (const full of [true, false]) {
			const layout = treeLayout(width, full, true);
			const boxes = [layout.root, ...layout.leaves];
			if (layout.second) boxes.push(layout.second);
			boxes.forEach((a, i) => {
				assert.ok(a.x - a.w / 2 >= 0 && a.x + a.w / 2 <= width);
				for (const b of boxes.slice(i + 1)) assert.ok(!overlap(a, b));
			});
			for (const { from, to } of layout.branches) {
				const parent =
					from[1] === bottom(layout.root) ? layout.root : layout.second;
				leaves(from, parent);
				assert.ok(boxes.some((b) => b.x === to[0] && b.y === to[1]));
			}
		}
	}
});

test("the overfitting example keeps its approved scores", () => {
	assert.deepEqual([training.length, testing.length], [90, 160]);
	const score = (depth, leaf) => {
		const tree = grow(training, depth, leaf);
		return [
			Math.round(100 * accuracy(tree, training)),
			Math.round(100 * accuracy(tree, testing)),
			regions(tree).length,
		];
	};
	assert.deepEqual(score(4, 1), [97, 78, 10]);
	// Depth raises the training score while the test score falls behind.
	const [train, unseen] = score(8, 1);
	assert.equal(train, 100);
	assert.ok(unseen < train);
	// The caption says very large leaves cost test accuracy at any real depth.
	for (let depth = 3; depth <= 9; depth++)
		for (let leaf = 9; leaf <= 15; leaf++)
			assert.ok(score(depth, leaf)[1] < score(depth, 8)[1]);
});

test("the shaded regions tile the plot, match predictions and respect the leaf size", () => {
	for (const [depth, leaf] of [
		[1, 1],
		[4, 1],
		[9, 1],
		[9, 15],
	]) {
		const tree = grow(training, depth, leaf);
		const tiles = regions(tree);
		close(
			tiles.reduce((s, t) => s + (t.right - t.left) * (t.top - t.bottom), 0),
			1,
		);
		assert.ok(tiles.length <= 2 ** depth);
		for (const t of tiles) {
			const rows = training.filter(
				(r) => r.x >= t.left && r.x < t.right && r.y >= t.bottom && r.y < t.top,
			);
			assert.ok(rows.length >= leaf);
			for (const r of rows) assert.equal(predict(tree, r), t.a);
		}
	}
});
