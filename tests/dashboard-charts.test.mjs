import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import test from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { runnerImport } from "vite";

const load = async (path) =>
	(
		await runnerImport(`./src/${path}`, {
			resolve: { alias: { "@": resolve("src") } },
		})
	).module;
const [scale, axis, legend, interval, scrubber, plot, bar, latent] =
	await Promise.all(
		[
			"registry/visualization/scale.ts",
			"registry/visualization/axis.tsx",
			"registry/visualization/legend.tsx",
			"registry/visualization/interval.tsx",
			"registry/visualization/scrubber.tsx",
			"features/nhl/components/win-probability-plot.tsx",
			"features/nhl/components/split-bar.tsx",
			"features/latent/components/latent-space.tsx",
		].map(load),
	);
const html = (component, props, ...children) =>
	renderToStaticMarkup(h(component, props, ...children));
const frame = scale.plotFrame({
	width: 400,
	height: 200,
	x: [0, 100],
	y: [100, 0],
	margin: { left: 40, right: 20, top: 10, bottom: 30 },
});

test("the grid is dashed, except at the baseline", () => {
	const lines = html(axis.Grid, { frame, x: [50], y: [0, 50], baseline: 50 });
	assert.match(lines, /d="M40 10H380"[^>]*stroke-dasharray="3 4"/);
	assert.match(lines, /d="M40 90H380" stroke="var\(--muted-foreground\)"\/?>/);
	assert.match(lines, /d="M210 10V170"[^>]*stroke-dasharray="3 5"/);
});

test("tick values are 12px text beside the plot or at its right edge", () => {
	const left = html(axis.Ticks, { frame, y: [50], formatY: (v) => `${v}%` });
	assert.match(left, /<text x="32" y="90" font-size="12".*>50%<\/text>/);
	const right = html(axis.Ticks, { frame, y: [50], side: "right" });
	assert.match(right, /<text x="400" y="90"[^>]*text-anchor="end"/);
});

test("the legend takes a shape or the chart's own glyph", () => {
	const key = html(legend.Legend, {
		items: [
			["red", "Many", "dot"],
			["red", "Few", "ring"],
			["red", "Even", "dash"],
			["red", "Blocked", h("svg", { "data-own": "" })],
		],
	});
	assert.match(key, /fill="red"[^>]*><\/circle><\/svg>Many/);
	assert.match(key, /fill="none" stroke="red"[^>]*><\/circle><\/svg>Few/);
	assert.match(key, /stroke-dasharray="4 3"><\/path><\/svg>Even/);
	assert.match(key, /<svg data-own=""><\/svg>Blocked/);
});

test("an interval runs along either axis, in pixels or percentages", () => {
	const mark = { at: 6, low: "40%", high: "60%", value: "50%", color: "red" };
	const across = html(interval.Interval, { axis: "x", ...mark });
	assert.match(across, /<line x1="40%" x2="60%" y1="6" y2="6">/);
	assert.match(across, /<circle cx="50%" cy="6"/);
	const up = html(interval.Interval, {
		...{ axis: "y", at: 6, low: 90, high: 20, value: 50, color: "red" },
		mark: "ring",
	});
	assert.match(up, /<line x1="6" x2="6" y1="90" y2="20">/);
	assert.match(up, /<circle cx="6" cy="50"[^>]*fill="var\(--background\)"/);
});

test("a scrubber is one named slider that speaks for its drawing", () => {
	const slider = html(
		scrubber.Scrubber,
		{
			...{ name: "Win chance by play", count: 12, index: 4, size: frame },
			...{ valueText: "Play 5. WSH 54%", describedBy: "help" },
			...{ nearest: () => 0, preview() {}, select() {} },
		},
		h("svg"),
	);
	assert.match(slider, /^<div role="slider" tabindex="0"/);
	assert.match(
		slider,
		/aria-valuemin="1" aria-valuemax="12" aria-valuenow="5"/,
	);
	assert.match(
		slider,
		/aria-valuetext="Play 5. WSH 54%" aria-describedby="help"/,
	);
	// Vertical swipes scroll the page and two fingers zoom it.
	assert.match(slider, /touch-pan-y touch-pinch-zoom/);
	assert.match(slider, /<div aria-hidden="true"><svg>/);
});

test("the win probability plot has room for its labels at every width", () => {
	for (const width of [252, 326, 447, 448, 511, 512, 900])
		for (const isTimeline of [true, false])
			for (const offScale of [true, false]) {
				const f = plot.probabilityFrame(
					{ width, height: 240 },
					isTimeline,
					offScale,
				);
				const phone = plot.isPhoneTimeline(width, isTimeline);
				assert.ok((phone ? f.width - f.right : f.left) >= 40);
				// The away team's end is at the top.
				assert.deepEqual([f.y(0), f.y(100)], [f.top, f.bottom]);
				// 12px text, centred 36px or 16px below the plot, stays inside.
				assert.ok(f.bottom + (offScale ? 36 : 16) + 6 <= f.height);
			}
});

test("a team with nothing leaves no gap in the split bar", () => {
	assert.equal(
		html(bar.SplitBar, { away: 0, home: 3 }).match(/bg-/g).length,
		1,
	);
	assert.equal(
		html(bar.SplitBar, { away: 2, home: 3 }).match(/bg-/g).length,
		2,
	);
});

test("the map's topic colours are the --chart tokens", () => {
	const css = readFileSync("src/index.css", "utf8");
	assert.deepEqual(
		latent.TOPIC_COLORS,
		latent.TOPIC_COLORS.map(
			(_, i) => css.match(new RegExp(`--chart-${i + 1}: (#\\w+);`))[1],
		),
	);
});

/** Every source file reached by static imports, which is what a page loads. */
function reached(entries) {
	const seen = new Set();
	const visit = (file) => {
		if (seen.has(file)) return;
		seen.add(file);
		const code = readFileSync(file, "utf8");
		for (const [, clause, path] of code.matchAll(
			/^(?:import|export) ([^;]*?)from "@\/([^"]+)";/gms,
		)) {
			if (clause.startsWith("type ")) continue;
			const next = [".ts", ".tsx", ""]
				.map((end) => `src/${path}${end}`)
				.find(existsSync);
			assert.ok(next, `${file} imports ${path}`);
			visit(next);
		}
	};
	entries.forEach(visit);
	return [...seen];
}
const sources = (folder) =>
	readdirSync(folder, { recursive: true })
		.filter((name) => /\.tsx?$/.test(name))
		.map((name) => join(folder, name));

test("the NHL pages never load KaTeX", () => {
	const files = reached([
		...sources("src/features/nhl"),
		"src/app/routes/live-nhl.tsx",
		"src/app/routes/nhl-performance.tsx",
	]);
	assert.ok(files.includes("src/registry/visualization/scrubber.tsx"));
	assert.deepEqual(
		files.filter((f) => /from "(katex|rehype-katex)/.test(readFileSync(f))),
		[],
	);
});

test("the blog list doesn't load the 3D map for its topic dots", () => {
	const files = reached(["src/app/routes/blog.tsx"]);
	assert.ok(files.includes("src/features/latent/components/topic-dot.tsx"));
	assert.deepEqual(
		files.filter((f) => /from "three["/]/.test(readFileSync(f))),
		[],
	);
});

test("the writing map doesn't load the figure controls", () => {
	assert.deepEqual(
		reached(sources("src/features/latent")).filter((f) =>
			f.startsWith("src/registry/visualization/"),
		),
		[],
	);
});
