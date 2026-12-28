import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { after, afterEach } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Router } from "react-router-dom";
import { createServer } from "vite";

const vite = await createServer({
	server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());
const { focusVisible, SectionList, SelectedSection } = await vite.ssrLoadModule(
	"/src/features/latent/components/latent-explorer.tsx",
);
const { useLabEntry } = await vite.ssrLoadModule(
	"/src/features/latent/hooks/use-lab-entry.ts",
);
const { MarkdownText } = await vite.ssrLoadModule(
	"/src/registry/markdown-text.tsx",
);
const { EMPTY, entryState } = await vite.ssrLoadModule(
	"/src/features/latent/utils/lab-entry.ts",
);
const layout = JSON.parse(
	readFileSync(new URL("../public/latent/layout.json", import.meta.url)),
);

afterEach(() => {
	delete globalThis.window;
	delete globalThis.sessionStorage;
});

/** The hook as a page that has just opened this history entry sees it. */
function visit(location) {
	let lab;
	function Page() {
		lab = useLabEntry(location.pathname === "/lab/latent");
		return null;
	}
	renderToStaticMarkup(
		createElement(
			Router,
			{ location, navigationType: "POP", navigator: {} },
			createElement(Page),
		),
	);
	return lab;
}

test("Back straight after a paste, then Forward, keeps the paste and the fold", () => {
	const stored = new Map();
	globalThis.sessionStorage = {
		getItem: (name) => stored.get(name) ?? null,
		setItem: (name, value) => stored.set(name, value),
		removeItem: (name) => stored.delete(name),
	};
	const timers = [];
	const history = {
		state: null,
		replaceState(state) {
			this.state = structuredClone(state);
		},
	};
	globalThis.window = {
		history,
		clearTimeout: () => {},
		setTimeout: (task) => timers.push(task),
	};
	const entry = (pathname, key) => ({
		pathname,
		search: "",
		hash: "",
		key,
		state: entryState(EMPTY),
	});
	const lab = entry("/lab/latent", "lab");
	const home = entry("/", "home");

	history.state = { key: "lab", idx: 1, usr: lab.state };
	const page = visit(lab);
	page.keep({ query: "a whole paste" });
	page.keep({ expanded: ["blog/ppo"] });
	assert.equal(timers.length, 2);

	// Back, before the timer. The late write must not reach the home page.
	history.state = { key: "home", idx: 0, usr: home.state };
	for (const task of timers) task();
	assert.deepEqual(history.state.usr, home.state);
	assert.equal(visit(home).entry.query, "");

	// Forward. The browser has only what the entry held before the paste.
	const { entry: found } = visit(lab);
	assert.equal(found.query, "a whole paste");
	assert.deepEqual(found.expanded, ["blog/ppo"]);
	// The draft outlives a reload, and a new visit with the same key ignores it.
	assert.match(stored.get("latent-drafts"), /a whole paste/);
	assert.equal(visit({ ...lab, state: null }).entry.query, "");

	// Once the entry can be written, nothing is left behind.
	history.state = { key: "lab", idx: 1, usr: lab.state };
	visit(lab).note({});
	assert.equal(history.state.usr.latent.query, "a whole paste");
	assert.equal(stored.size, 0);
});

test("a refused write keeps the draft", () => {
	const lab = {
		pathname: "/lab/latent",
		search: "",
		hash: "",
		key: "busy",
		state: entryState(EMPTY),
	};
	globalThis.window = {
		clearTimeout: () => {},
		setTimeout: () => 1,
		history: {
			state: { key: "busy" },
			replaceState() {
				throw new Error("too many calls");
			},
		},
	};
	const page = visit(lab);
	page.keep({ query: "knots" });
	page.note({});
	assert.equal(visit(lab).entry.query, "knots");
});

const preview = (id) => {
	const chunk = layout.chunks.findIndex((c) => c.id === id);
	return renderToStaticMarkup(
		createElement(
			MemoryRouter,
			{ initialEntries: ["/lab/latent"] },
			createElement(SelectedSection, {
				layout,
				chunk,
				section: true,
				neighbours: [],
				onSelect: () => {},
				onClose: () => {},
			}),
		),
	);
};

test("citations in a preview lead to the article that lists them", () => {
	assert.match(
		preview("blog/braids#alexander-s-theorem"),
		/<a href="\/blog\/braids#adams"[^>]*>\[1\]<\/a>/,
	);
	let cited = 0;
	for (const { id, doc, snippet } of layout.chunks) {
		const targets = [...snippet.matchAll(/\]\(#([^)]+)\)/g)];
		if (!targets.length) continue;
		cited += targets.length;
		const html = preview(id);
		assert.doesNotMatch(html, /href="#/, id);
		const source = readFileSync(
			new URL(`../src/content/${layout.docs[doc].id}.md`, import.meta.url),
			"utf8",
		);
		for (const [, target] of targets) {
			assert.ok(html.includes(`href="${layout.docs[doc].href}#${target}"`), id);
			assert.ok(source.includes(`id="${target}"`), `${id} cites ${target}`);
		}
	}
	assert.ok(cited > 1);
});

test("other links, and text without a source, stay as they are", () => {
	const render = (props) =>
		renderToStaticMarkup(
			createElement(MemoryRouter, null, createElement(MarkdownText, props)),
		);
	const content = "[a](https://example.com/x#y) [b](/blog/ppo) [c](#d)";
	assert.equal(
		render({ content, source: "/blog/braids" }),
		'<span class=""><a href="https://example.com/x#y">a</a> <a href="/blog/ppo">b</a> <a href="/blog/braids#d" data-discover="true">c</a></span>',
	);
	assert.match(render({ content }), /<a href="#d">c<\/a>/);
});

test("results replace the index without replacing the notice above it", () => {
	const notice = createElement("p");
	const [before, after] = ["index", "results-bellman"].map(
		(id) =>
			SectionList({ id, hidden: false, notice, children: null }).props.children,
	);
	assert.equal(before[0], notice);
	assert.equal(after[0], notice);
	assert.notEqual(before[1].key, after[1].key);
});

test("with no row to return to, the focus stays on the screen", () => {
	globalThis.window = { innerHeight: 568 };
	const focused = [];
	const place = (name, top, bottom) => ({
		getBoundingClientRect: () => ({ top, bottom, width: 288 }),
		focus: (options) => focused.push([name, options]),
	});
	const still = { preventScroll: true };
	// A short phone, where a dot was tapped with the pane still below.
	focusVisible(place("pane", 610, 1200), place("map", 240, 580));
	focusVisible(place("pane", 60, 660), place("map", -300, 40));
	focusVisible(place("pane", 610, 1200), place("map", -400, -60));
	focusVisible(place("pane", 610, 1200), null);
	assert.deepEqual(focused, [
		["map", still],
		["pane", still],
	]);
});
