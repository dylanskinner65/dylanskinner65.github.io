import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { runnerImport } from "vite";

const {
	module: {
		closeSection,
		EMPTY,
		entryState,
		findSection,
		isSaved,
		labPath,
		openSection,
		readEntry,
		searchLink,
		sectionLink,
	},
} = await runnerImport("./src/features/latent/utils/lab-entry.ts", {
	resolve: { alias: { "@": resolve("src") } },
});

const layout = JSON.parse(
	readFileSync(
		new URL("../public/latent/layout.json", import.meta.url),
		"utf8",
	),
);
const PPO = "blog/ppo#conclusion";
const NEXT = "blog/mdp-bo#the-bellman-equation-0";

/** A tab's history. Each entry is an address and a state, as in a browser. */
function tab(address, state = null) {
	const entries = [{ address, state }];
	let at = 0;
	const go = (entry, replace) => {
		if (!replace) entries.splice(++at);
		entries[at] = {
			address: labPath(entry),
			state: structuredClone(entryState(entry)),
		};
	};
	const now = () =>
		readEntry(
			new URL(entries[at].address, "https://x").search,
			entries[at].state,
		);
	return {
		entries,
		now,
		at: () => at,
		step: (by) => {
			at += by;
		},
		change: (change) => go({ ...now(), ...change }, true),
		open: (id, row = null) => {
			const isOpen =
				now().section !== null &&
				findSection(layout, now().section).chunk !== null;
			const { list, next } = openSection(now(), isOpen, id, true, row);
			if (list) go(list, true);
			go(next, !list);
		},
		close: () => {
			const next = closeSection(now(), at > 0);
			if (next) go(next, true);
			else at--;
		},
	};
}

test("the sections these tests open are on the map", () => {
	for (const id of [PPO, NEXT])
		assert.equal(layout.chunks[findSection(layout, id).chunk]?.id, id);
});

test("a typed search is never in the address", () => {
	const lab = tab("/lab/latent");
	lab.change({ query: "salary advice", shared: false });
	lab.change({ topic: "rl" });
	lab.open(PPO, PPO);
	lab.open(NEXT);
	for (const { address } of lab.entries)
		assert.doesNotMatch(address, /salary|q=/);
	assert.equal(lab.now().query, "salary advice");
});

test("a section adds one step, a neighbour replaces it, and Back finds the row", () => {
	const lab = tab("/lab/latent?topic=rl");
	lab.change({ query: "PPO", expanded: ["blog/ppo"] });
	lab.open(PPO, PPO);
	assert.equal(lab.entries.length, 2);
	assert.equal(lab.now().section, PPO);
	lab.open(NEXT);
	assert.equal(lab.entries.length, 2);
	assert.equal(lab.now().section, NEXT);

	lab.close();
	const list = lab.now();
	assert.equal(lab.at(), 0);
	assert.deepEqual(
		[list.query, list.topic, list.section, list.focus, list.expanded],
		["PPO", "rl", null, PPO, ["blog/ppo"]],
	);
	lab.step(1);
	assert.deepEqual(
		[lab.now().query, lab.now().topic, lab.now().section],
		["PPO", "rl", NEXT],
	);
});

test("Close on a shared section stays in the lab", () => {
	const lab = tab(sectionLink(PPO));
	assert.equal(lab.now().section, PPO);
	assert.equal(lab.now().query, "");
	lab.close();
	assert.equal(lab.entries.length, 1);
	assert.equal(lab.entries[0].address, "/lab/latent");
	// A copied tab can claim a list that its history doesn't have.
	assert.equal(closeSection({ ...EMPTY, pushed: true }, false).section, null);
});

test("typing over a section leaves nothing for Close to go back to", () => {
	const lab = tab("/lab/latent");
	lab.open(PPO);
	lab.change({ query: "knots", section: null, pushed: false });
	assert.equal(lab.entries[1].address, "/lab/latent");
	lab.open(NEXT, NEXT);
	lab.close();
	assert.equal(lab.at(), 1);
	assert.equal(lab.now().query, "knots");
});

test("a shared search keeps q until it is edited", () => {
	assert.equal(
		searchLink("  clipped \n objective "),
		"/lab/latent?q=clipped+objective",
	);
	const lab = tab(searchLink("a&section=x#y 100% §"));
	assert.equal(lab.now().query, "a&section=x#y 100% §");
	assert.equal(lab.now().section, null);
	assert.equal(lab.now().shared, true);
	lab.open(PPO, PPO);
	assert.match(lab.entries[1].address, /q=/);
	lab.close();
	lab.change({ query: "a", shared: false });
	assert.equal(lab.entries[0].address, "/lab/latent");
});

test("a section link names the section and nothing else", () => {
	const link = new URL(sectionLink(PPO), "https://x");
	assert.deepEqual([...link.searchParams], [["section", PPO]]);
	assert.equal(link.hash, "");
	for (const { id } of layout.chunks)
		assert.equal(
			readEntry(new URL(sectionLink(id), "https://x").search, null).section,
			id,
		);
});

test("a section that has gone leads to its post, never to another section", () => {
	const found = findSection(layout, PPO);
	assert.equal(layout.chunks[found.chunk].id, PPO);
	const renamed = findSection(layout, "blog/ppo#old-name");
	assert.equal(renamed.chunk, null);
	assert.equal(layout.docs[renamed.doc].id, "blog/ppo");
	for (const id of [
		"blog/never#x",
		"",
		"#",
		"https://example.com",
		"__proto__",
	])
		assert.deepEqual(findSection(layout, id), { chunk: null, doc: null }, id);
});

test("opening a section from a missing one doesn't leave the missing one behind", () => {
	const lab = tab(sectionLink("blog/ppo#old-name"));
	lab.open(PPO, PPO);
	assert.equal(lab.entries.length, 2);
	lab.close();
	assert.equal(lab.now().section, null);
	assert.equal(lab.now().focus, PPO);
});

test("the home page passes its search and topic on, with only the topic in the link", () => {
	const home = { ...EMPTY, query: "PPO", topic: "rl" };
	assert.equal(labPath(home), "/lab/latent?topic=rl");
	const lab = tab(labPath(home), entryState(home));
	assert.equal(lab.now().query, "PPO");
	assert.equal(lab.now().topic, "rl");
	// Back on the home page, whose address says nothing about the map.
	assert.deepEqual(readEntry(null, entryState(home)), home);
	// The same link in a new tab has no state.
	assert.equal(readEntry("?topic=rl", null).query, "");
});

test("state written by something else is ignored", () => {
	for (const state of [
		null,
		undefined,
		3,
		"x",
		{},
		{ latent: null },
		{ returnRow: "a" },
	]) {
		assert.equal(isSaved(state), false);
		assert.deepEqual(readEntry("", state), EMPTY);
	}
	const odd = readEntry("", {
		latent: { query: 4, expanded: ["a", 1], focus: {}, pushed: "yes" },
	});
	assert.deepEqual(odd, { ...EMPTY, expanded: ["a"] });
	assert.deepEqual(readEntry("?topic=&section=&q=", null), EMPTY);
	assert.equal(readEntry("?q=%E0%A4%A", null).shared, true);
});
