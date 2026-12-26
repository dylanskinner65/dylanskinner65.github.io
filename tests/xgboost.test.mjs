import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { runnerImport } from "vite";

const {
	module: { steps, loss, compareSplits },
} = await runnerImport("./src/registry/xgboost/model.ts", {
	resolve: { alias: { "@": resolve("src") } },
});
const close = (actual, expected) =>
	assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} vs ${expected}`);

test("the Newton step minimizes the local quadratic and both methods stop at the minimum", () => {
	for (const s of [-1, -0.55, 0, 0.35, 1.45, Math.log(2) / 2]) {
		const { gradient, newton, quadratic } = steps(s);
		close(quadratic(s), loss(s));
		close(quadratic(newton + 0.1), quadratic(newton - 0.1));
		assert.ok(quadratic(newton) <= quadratic(s) + 1e-10);
		close(gradient, s - 0.07 * (2 * Math.exp(s) - 4 * Math.exp(-s)));
	}
	const s = Math.log(2) / 2;
	close(steps(s).newton, s);
	close(steps(s).gradient, s);
});

test("the chest pain split separates the update per patient from the net gain", () => {
	const { splits, winners } = compareSplits(false, 1, 0.75);
	assert.deepEqual(winners, ["Chest pain"]);
	const { yes, no, parent, gain } = splits[0];
	assert.deepEqual(
		yes.rows.map((p) => p.id),
		[1, 2, 5],
	);
	assert.deepEqual(
		no.rows.map((p) => p.id),
		[3, 4, 6],
	);
	close(yes.w, 0.75);
	close(no.w, -0.25);
	close(parent.w, 2 / 7);
	close(gain, 1.125 + 0.125 - 2 / 7 - 0.75);
	assert.deepEqual(
		splits.map((s) => s.gain.toFixed(3)),
		["0.214", "-0.369", "-0.636", "-0.369"],
	);
});

test("the next tree gives patient 3 a positive total score in either winning split", () => {
	const { splits, winners } = compareSplits(true, 1, 0.4);
	assert.deepEqual(winners, ["Male", "Exercises"]);
	for (const split of splits.filter((s) => winners.includes(s.name))) {
		assert.equal(split.no.rows.length, 2);
		assert.ok(split.no.rows.some((p) => p.id === 3));
		assert.ok(split.no.w - 0.25 > 0);
	}
	assert.ok(compareSplits(true, 1, 1.5).best < 0);
});

test("changing the penalties leaves the first tree fixed and charges for one extra leaf", () => {
	for (const second of [false, true])
		for (const lambda of [0, 1, 2.5, 5]) {
			const { splits } = compareSplits(second, lambda, 1.5);
			for (const { yes, no, parent, gain } of splits) {
				close(yes.F + no.F, parent.F);
				close(yes.H + no.H, parent.H);
				close(
					parent.H,
					second
						? 3 * Math.exp(-0.75) + Math.exp(0.25) + 2 * Math.exp(-0.25)
						: 6,
				);
				for (const l of [yes, no, parent]) {
					close(l.F + (l.H + lambda) * l.w, 0);
					close(l.cost(l.w), -l.benefit);
				}
				close(
					gain,
					parent.cost(parent.w) - yes.cost(yes.w) - no.cost(no.w) - 1.5,
				);
			}
		}
});

const imports = { resolve: { alias: { "@": resolve("src") } } };

test("notebook cells have one selectable, accessible copy of each token", async () => {
	const {
		module: { renderNotebook },
	} = await runnerImport("./src/registry/notebook.tsx", imports);
	const value = "faces_X, faces_y = fetch_olivetti_faces(random_state=1)";
	const html = renderToStaticMarkup(
		createElement(
			"code",
			{},
			renderNotebook({ rows: [{ type: "text", value }], stylesheet: {} }),
		),
	);
	assert.match(html, /class="katex"/);
	assert.doesNotMatch(html, /<math|aria-hidden="true"/);
	assert.equal(html.replace(/<[^>]+>/g, ""), value);
});

test("typeset patient choices, disclosure, gains and leaf headers have spoken names", async () => {
	const {
		module: { Taylor, LeafWeight },
	} = await runnerImport("./src/registry/xgboost/curves.tsx", imports);
	const {
		module: { Gain },
	} = await runnerImport("./src/registry/xgboost/gain.tsx", imports);
	const taylor = renderToStaticMarkup(createElement(Taylor));
	assert.match(taylor, /aria-label="Patient 3, \+1"/);
	assert.match(taylor, /aria-label="Patient 4, −1"/);
	assert.match(
		renderToStaticMarkup(createElement(LeafWeight)),
		/aria-label="All 6 patients"/,
	);
	const html = renderToStaticMarkup(createElement(Gain));
	assert.match(html, /<summary[^>]*>Work through the numbers/);
	assert.match(html, /aria-label="Chest pain, net gain \+0.564"/);
	// The symbols need a spoken name. The words don't.
	assert.equal(html.match(/<th [^>]*aria-label="[^"]+"/g)?.length, 4);
	for (const word of ["Leaf", "Yes", "No", "Parent"])
		assert.match(html, new RegExp(`<th scope="(col|row)">${word}</th>`));
	assert.equal(
		html.match(/<td><span><span class="katex"><span class="katex-mathml">/g)
			?.length,
		12,
	);
});
