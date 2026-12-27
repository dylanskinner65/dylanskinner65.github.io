import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runnerImport } from "vite";

const {
	module: {
		balances,
		costs,
		edges,
		incidence,
		flowAt,
		totalCost,
		upgrade,
		splitCost,
		intersection,
	},
} = await runnerImport("./src/registry/convex/model.ts");

const net = (flow) =>
	incidence.map((row) => row.reduce((sum, d, j) => sum + d * flow[j], 0));

// Pick four independent roads. Conservation at A, B, C, D and E fixes the rest.
function* plans(limit = 6) {
	for (let ab = 4; ab <= 6; ab++) {
		const ad = 10 - ab;
		for (let bc = 2; bc <= limit; bc++) {
			for (let bd = 0; bd <= 6; bd++) {
				for (let be = 0; be <= 6; be++) {
					const bf = ab + 1 - bc - bd - be,
						cf = bc - 2,
						de = ad + bd - 3,
						ef = de + be + 4;
					if ([bf, cf, de, ef].every((x) => x >= 0 && x <= 6))
						yield [ab, ad, bc, bd, be, bf, cf, de, ef];
				}
			}
		}
	}
}

test("the matrix and prices in both Python examples match the network", () => {
	const post = readFileSync(
		"src/content/blog/convex-linear-opt-cvxpy.md",
		"utf8",
	);
	assert.deepEqual(edges, "AB AD BC BD BE BF CF DE EF".split(" "));
	for (const [name, data] of [
		["cost", costs],
		["A", incidence],
		["b", balances],
	]) {
		const declaration = `${name}=np.array(${JSON.stringify(data)})`;
		assert.equal(post.replaceAll(/\s/g, "").split(declaration).length, 3, name);
	}
	for (const col of edges.keys()) {
		assert.deepEqual(
			incidence.map((row) => row[col]).sort(),
			[-1, 0, 0, 0, 0, 1],
		);
	}
});

test("the unfinished deliveries only affect B and F", () => {
	for (let via = 0; via <= 4; via++) {
		for (let direct = 0; direct <= 5 - via; direct++) {
			const f = flowAt(via, direct),
				left = 5 - direct - via;
			assert.deepEqual(net(f), [10, 1 - left, -2, -3, 4, -10 + left]);
			assert.equal(totalCost(f), 61 + 9 * direct + 7 * via);
			assert.ok(f.every((n) => n >= 0 && n <= 6));
		}
	}
	assert.equal(totalCost(flowAt(2)), 102);
});

test("every feasible integer shipment satisfies the bound and the detour explains both optimal endpoints", () => {
	const all = [...plans()];
	for (const flow of all) {
		assert.deepEqual(net(flow), balances);
		assert.equal(totalCost(flow), 116 - flow[0] - 2 * flow[2] + flow[4]);
	}
	assert.deepEqual(
		all.filter((f) => totalCost(f) === 98),
		[flowAt(4), [6, 4, 6, 1, 0, 0, 4, 2, 6]],
	);
	for (const price of [8, 9, 10]) {
		const cost = (f) => totalCost(f) + (price - 9) * f[5];
		assert.equal(
			Math.min(...all.map(cost)),
			Math.min(splitCost(price, 0), splitCost(price, 1)),
		);
		for (const t of [0, 0.31411362, 0.5, 1]) {
			const f = [6, 4, 6, t, 0, 1 - t, 4, 1 + t, 5 + t];
			assert.ok(net(f).every((n, i) => Math.abs(n - balances[i]) < 1e-10));
			assert.ok(Math.abs(cost(f) - splitCost(price, t)) < 1e-10);
		}
	}
});

test("only the first additional unit of BC capacity saves money", () => {
	for (const capacity of [6, 7, 8, 9]) {
		const best = upgrade(capacity);
		assert.deepEqual(net(best.flows), balances);
		assert.equal(
			best.shipping,
			Math.min(...Array.from(plans(capacity), totalCost)),
		);
		assert.equal(best.total, [98, 97, 98, 99][capacity - 6]);
	}
});

test("the objective reaches the segment exactly between -9 and -6", () => {
	for (let i = -1000; i <= -500; i++) {
		const value = i / 100;
		const { x, y, valid } = intersection(value);
		assert.ok(Math.abs(-4 * x - 5 * y - value) < 1e-10);
		assert.equal(2 * x + y, 3);
		assert.equal(valid, x >= 0 && y >= 0 && x + 2 * y <= 3);
		assert.equal(valid, value >= -9 && value <= -6);
	}
});
