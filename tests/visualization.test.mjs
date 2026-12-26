import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build, runnerImport } from "vite";

const imports = { resolve: { alias: { "@": resolve("src") } } };
const load = async (name) =>
	(await runnerImport(`./src/registry/visualization/${name}`, imports)).module;
const [scale, format, labels, controls, interaction, drawing, plot] =
	await Promise.all(
		[
			"scale.ts",
			"format.ts",
			"plot-label.tsx",
			"controls.tsx",
			"interaction.tsx",
			"drawing.tsx",
			"plot.tsx",
		].map(load),
	);
const html = (component, props, ...children) =>
	renderToStaticMarkup(h(component, props, ...children));
const frame = scale.plotFrame({
	width: 400,
	height: 200,
	x: [-1, 3],
	y: [0, 10],
	margin: { left: 40, right: 20, top: 10, bottom: 30 },
});

test("scales map the data to the plot's edges and invert exactly", () => {
	assert.deepEqual([frame.x(-1), frame.x(3)], [40, 380]);
	// Larger values are higher on the screen.
	assert.deepEqual([frame.y(0), frame.y(10)], [170, 10]);
	for (const v of [-1, 0, 0.35, 3]) {
		assert.ok(Math.abs(frame.x.invert(frame.x(v)) - v) < 1e-12);
		assert.ok(Math.abs(frame.y.invert(frame.y(v)) - v) < 1e-12);
	}
	const { left, right, top, bottom } = scale.plotFrame({
		width: 400,
		height: 200,
		x: [0, 1],
		y: [0, 1],
	});
	assert.deepEqual([left, right, top, bottom], [31, 385, 12, 161]);
});

test("snap returns only values the matching slider can hold", () => {
	const range = { min: -1, max: 1.45, step: 0.05 };
	assert.equal(scale.snap(-9, range), -1);
	assert.equal(scale.snap(9, range), 1.45);
	assert.equal(scale.snap(0.324, range), 0.3);
	assert.equal(scale.snap(0.326, range), 0.35);
	// Steps count from min, as they do in a range input.
	assert.equal(scale.snap(3.1, { min: 0.5, max: 10, step: 2 }), 2.5);
	assert.equal(scale.snap(10, { min: 0, max: 10, step: 4 }), 8);
});

test("curves lift the pen outside the plot and lines join every point", () => {
	const identity = (v) => v;
	const path = scale.curvePath(-2, 2, identity, (v) => v * v, 0, 1);
	assert.equal(path.match(/M/g).length, 1);
	assert.match(path, /^M-1\.00 1\.00/);
	const split = scale.curvePath(-2, 2, identity, (v) => v * v, 1, 9);
	assert.equal(split.match(/M/g).length, 2);
	assert.equal(
		scale.linePath([
			{ x: 0, y: 1 },
			{ x: 2.345, y: 3 },
		]),
		"M0.00 1.00L2.35 3.00",
	);
});

test("numbers never show a negative zero", () => {
	assert.equal(format.fmt(-0.0001, 2), "0.00");
	assert.equal(format.signed(0.5, 1), "+0.5");
	assert.equal(format.signed(-0.5, 1), "-0.5");
	assert.equal(format.signed(-0.0001), "0.000");
});

test("a pointer reads the same data value however much the page is zoomed", () => {
	for (const zoom of [360 / 1120, 1, 2]) {
		const box = {
			getBoundingClientRect: () => ({
				left: 7,
				top: 11,
				width: 400 * zoom,
				height: 200 * zoom,
			}),
		};
		const at = interaction.dataPoint(
			{ clientX: 7 + 210 * zoom, clientY: 11 + 90 * zoom },
			box,
			frame,
		);
		assert.ok(Math.abs(at.x - 1) < 1e-9 && Math.abs(at.y - 5) < 1e-9);
	}
});

test("plot labels are hidden, placed by percentage and never block the plot", () => {
	const label = html(labels.PlotLabel, { frame, x: 100, y: 50 }, "x^2");
	assert.match(label, /aria-hidden="true"/);
	assert.match(label, /pointer-events-none/);
	assert.match(label, /left:25%;top:25%/);
	assert.match(label, /translate\(-50%, -50%\)/);
	assert.match(label, /class="katex"/);
	const css = readFileSync("src/registry/visualization/plot-label.css", "utf8");
	assert.match(css, /\.plot-label \.katex \{\s*font-size: 1em !important/);
	assert.match(readFileSync("src/index.css", "utf8"), /plot-label\.css/);
});

test("a tooltip lines its own edge up with the plot's edge at both ends", () => {
	const tip = (x, y) => html(labels.PlotTooltip, { frame, x, y }, "Note");
	assert.match(tip(0, 100), /left:0%.*translate\(0%, calc\(-100%/);
	assert.match(tip(400, 100), /left:100%.*translate\(-100%, calc\(-100%/);
	// Near the top there is no room above the point.
	assert.match(tip(200, 20), /translate\(-50%, 0\.75rem\)/);
});

test("ticks and grid lines share the frame's coordinates", () => {
	const grid = renderToStaticMarkup(
		h("svg", {}, h(plot.GridLines, { frame, x: [1], y: [0, 5] })),
	);
	assert.match(grid, /M40 170H380" stroke="var\(--muted-foreground\)">/);
	assert.match(grid, /M40 90H380" stroke="var\(--input\)" stroke-dasharray/);
	assert.match(grid, /M210 10V170/);
	const ticks = html(plot.TickLabels, {
		frame,
		x: [1],
		y: [5],
		formatY: (v) => `${v}\\%`,
	});
	assert.match(ticks, /left:52\.5%/);
	assert.match(ticks, /top:45%/);
	assert.match(ticks, /5%/);
	assert.match(ticks, /font-size:12px/);
});

test("two clipped plots on one page don't share a clip path", () => {
	const markup = renderToStaticMarkup(
		h("svg", {}, h(drawing.Clip, { frame }), h(drawing.Clip, { frame })),
	);
	const ids = [...markup.matchAll(/<clipPath id="([^"]+)"/g)].map((m) => m[1]);
	assert.equal(new Set(ids).size, 2);
	for (const id of ids) assert.ok(markup.includes(`url(#${id})`));
});

test("every control has a name, a value and a 44px target", () => {
	const noop = () => {};
	const options = html(controls.Options, {
		label: "Method",
		names: ["Ridge", "Lasso"],
		active: 1,
		select: noop,
	});
	assert.match(options, /<fieldset aria-label="Method"/);
	assert.match(options, /aria-pressed="false"[^>]*>Ridge/);
	assert.match(options, /aria-pressed="true"[^>]*>Lasso/);
	assert.match(options, /min-h-11/);

	const slider = html(controls.Slider, {
		label: "Share",
		value: 0.25,
		max: 1,
		step: 0.05,
		format: (v) => `${v * 100}\\%`,
		onChange: noop,
	});
	const [, id] = slider.match(/<label for="([^"]+)">Share/);
	assert.ok(slider.includes(`<input id="${id}" type="range" min="0" max="1"`));
	assert.match(slider, /h-11/);
	assert.match(slider, /25%/);

	const stepper = (value, slider) =>
		html(controls.Stepper, {
			value,
			max: 3,
			onChange: noop,
			text: `Step ${value}`,
			previous: "Previous step",
			next: "Next step",
			slider,
		});
	assert.match(stepper(0), /aria-label="Previous step" aria-disabled="true"/);
	assert.match(stepper(1), /aria-disabled="false"/);
	assert.match(stepper(1), /Next step/);
	assert.match(stepper(3), /Restart/);
	assert.doesNotMatch(stepper(1), /type="range"/);
	assert.match(stepper(1, "Step"), /type="range" aria-label="Step"/);

	const range = { min: 0, max: 10, step: 0.5 };
	const handle = html(interaction.DragHandle, {
		frame,
		axis: "y",
		at: { x: 1, y: 5 },
		name: "Left end",
		color: "red",
		onChange: noop,
		...range,
	});
	assert.match(handle, /left:52\.5%;top:45%/);
	assert.match(handle, /size-11.*aria-label="Left end".*value="5"/);

	const inspector = (index) =>
		html(interaction.Inspector, {
			name: "Inspect a point",
			count: 4,
			index,
			select: noop,
			valueText: (i) => `Point ${i + 1}`,
		});
	assert.match(inspector(2), /aria-valuetext="Point 3".*value="3"/);
	assert.doesNotMatch(inspector(null), /aria-valuetext/);
});

test("the showcase page isn't in the production build", async () => {
	assert.ok(existsSync("src/app/routes/dev/visualization.tsx"));
	// Loading the components above switched this process to development.
	process.env.NODE_ENV = "production";
	const { output } = await build({
		logLevel: "silent",
		build: { write: false },
	});
	const chunks = output.filter((o) => o.type === "chunk");
	const modules = chunks.flatMap((c) => c.moduleIds);
	assert.ok(modules.some((id) => id.endsWith("/routes/blog.tsx")));
	assert.deepEqual(
		modules.filter((id) => id.includes("/routes/dev/")),
		[],
	);
	assert.ok(!chunks.some((c) => c.code.includes("dev/visualization")));
});
