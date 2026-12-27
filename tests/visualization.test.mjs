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
const [
	scale,
	format,
	labels,
	controls,
	interaction,
	drawing,
	plot,
	axis,
	legend,
	workings,
	math,
	frames,
	links,
	rotation,
] = await Promise.all(
	[
		"scale.ts",
		"format.ts",
		"plot-label.tsx",
		"controls.tsx",
		"interaction.tsx",
		"drawing.tsx",
		"plot.tsx",
		"axis.tsx",
		"legend.tsx",
		"workings.tsx",
		"math-text.tsx",
		"../figure-frame.tsx",
		"../figure-links.tsx",
		"rotation.tsx",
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
	// A tall mark's note goes above its top or below its bottom, never on it.
	const tall = (y, bottom) =>
		html(labels.PlotTooltip, { frame, x: 200, y, bottom }, "Note");
	assert.match(tall(100, 140), /top:50%.*calc\(-100%/);
	assert.match(tall(20, 90), /top:45%.*translate\(-50%, 0\.75rem\)/);
});

test("ticks and grid lines share the frame's coordinates", () => {
	const grid = renderToStaticMarkup(
		h("svg", {}, h(axis.Grid, { frame, x: [1], y: [0, 5] })),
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

test("legends and readouts take maths, and a ring isn't filled", () => {
	const renderLabel = (label) => h("em", {}, label);
	const key = html(legend.Legend, {
		items: [
			["red", "a", "ring"],
			["blue", "b", "dot"],
		],
		renderLabel,
	});
	assert.match(key, /fill="none" stroke="red"[^>]*><\/circle><\/svg><em>a/);
	assert.match(key, /fill="blue"/);
	const maths = { items: [["red", "Tree $4$"]], renderLabel: math.math };
	assert.match(html(legend.Legend, maths), /Tree <span/);
	const items = [["a", "1", "red"]];
	assert.match(html(controls.Readouts, { items, renderLabel }), /<em>a<\/em>/);
	assert.match(html(controls.Readouts, { items }), /auto-cols-fr/);
	assert.match(
		html(controls.Readouts, { items, fitted: true }),
		/auto-cols-max/,
	);
});

test("workings start folded behind a 44px summary", () => {
	const markup = html(
		workings.Workings,
		{},
		h(workings.Equation, {}, "\\sum_i x_i"),
	);
	assert.match(markup, /^<details class="[^"]*"><summary class="[^"]*min-h-11/);
	assert.match(markup, /Work through the numbers/);
	assert.match(markup, /\\displaystyle \\sum_i x_i/);
	assert.match(html(workings.Workings, { open: true }), /^<details open=""/);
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

test("a sentence sets its maths and keeps closing marks beside it", () => {
	const text = html(math.MathText, {}, "Step $12$, of $180$ (or $x^2$).");
	assert.equal(text.match(/class="katex"/g).length, 3);
	assert.ok(!text.includes("$"));
	assert.match(text, /^Step <span class="whitespace-nowrap">/);
	assert.match(text, /<\/span>,<\/span> of <span/);
	assert.match(text, /<\/span>\)\.<\/span>$/);
	assert.equal(html(math.MathText, {}, "No maths."), "No maths.");
});

test("a plot label takes words with maths, and an outline", () => {
	const label = (props, text) =>
		html(labels.PlotLabel, { frame, x: 0, y: 0, ...props }, text);
	const mixed = label({ halo: true }, "Step $12$");
	assert.match(mixed, /Step <span/);
	assert.match(mixed, /-webkit-text-stroke:3px var\(--background\)/);
	assert.doesNotMatch(label({}, "12"), /text-stroke/);
	// The words in a Drawing are SVG, but its maths waits for the HTML layer.
	const picture = html(
		drawing.Drawing,
		{ width: 200, height: 100, label: "Two" },
		h(drawing.Label, { x: 0, y: 0, halo: true }, "Word"),
		h(labels.MathLabel, { x: 10, y: 10 }, "2"),
	);
	assert.match(picture, /paint-order="stroke"[^>]*>Word/);
	assert.doesNotMatch(picture, /katex|foreignObject/);
	assert.match(picture, /<\/svg><div class="pointer-events-none absolute/);
});

test("maths in a name is set for the eye and spelled out for the ear", () => {
	const noop = () => {};
	const options = html(controls.Options, {
		label: "Start",
		names: ["$-6.3$", "$-6.2$"],
		accessibleName: (name) => name.replaceAll("$", ""),
		active: -1,
		select: noop,
		wrap: true,
	});
	assert.match(options, /aria-label="-6\.3" aria-pressed="false"/);
	// Browsers leave MathML out of a name, so a number is spelled out by default.
	const bins = html(controls.Options, {
		label: "Bins",
		names: ["$6$ bins", "Other"],
		active: 0,
		select: noop,
	});
	assert.match(bins, /aria-label="6 bins"/);
	assert.doesNotMatch(bins, /aria-label="Other"/);
	assert.doesNotMatch(options, /aria-pressed="true"/);
	assert.match(options, /grid-cols-2/);
	assert.match(options, /class="katex"/);

	const bars = html(controls.BarOptions, {
		label: "Weighted Gini",
		hint: "Lower is better",
		items: [
			{ name: "Up", value: 1 },
			{ name: "Down", value: -0.5 },
		],
		valueName: "Gini",
		domain: [-1, 1],
		active: 1,
		select: noop,
	});
	assert.match(bars, /aria-label="Down, Gini -0\.500" aria-pressed="true"/);
	assert.match(bars, /min-h-11/);
	// Both bars start at zero, halfway along.
	assert.match(bars, /left:50%;width:50%/);
	assert.match(bars, /left:25%;width:25%/);
});

test("every mark in a legend has its own shape", () => {
	const marks = [undefined, "dot", "ring", "square", "diamond", "dash", "dots"];
	const drawn = marks.map((mark) =>
		html(legend.Swatch, { color: "red", mark }),
	);
	assert.equal(new Set(drawn).size, marks.length);
	for (const swatch of drawn) assert.match(swatch, /aria-hidden="true"/);
});

test("a stepper can restart elsewhere and hold another action", () => {
	const calls = [];
	const props = {
		value: 3,
		max: 3,
		onChange: (n) => calls.push(n),
		previous: "Back",
		next: "Add tree $4$",
		restart: "Start over",
		restartAt: 1,
	};
	const markup = html(controls.Stepper, props, h("b", {}, "New sample"));
	assert.match(markup, /<b>New sample<\/b>/);
	assert.match(markup, /Start over/);
	assert.match(
		html(controls.Stepper, { ...props, value: 2 }),
		/aria-label="Add tree 4"/,
	);
	assert.match(
		html(controls.Stepper, { ...props, value: 2 }),
		/Add tree <span/,
	);
	const buttons = controls.Stepper(props).props.children;
	buttons.find((b) => b?.props?.className?.includes("ml-auto")).props.onClick();
	assert.deepEqual(calls, [1]);

	const arrow = (disabled) =>
		controls.StepArrow({
			to: "next",
			label: "Next",
			disabled,
			onClick: () => calls.push("next"),
		});
	// It stays focusable at the end, so a keyboard user isn't thrown out.
	arrow(true).props.onClick();
	assert.deepEqual(calls, [1]);
	assert.equal(arrow(true).props["aria-disabled"], true);
	arrow(false).props.onClick();
	assert.deepEqual(calls, [1, "next"]);
});

test("only a tap or a sideways drag counts as a press", () => {
	// Each step is [type, x, y]. The browser cancels by taking the capture back.
	const play = (steps, pointerType = "touch", options = {}) => {
		const calls = [];
		let press;
		function Probe() {
			press = interaction.usePress({
				down: () => 1,
				drag: () => calls.push("drag"),
				up: () => calls.push("up"),
				cancel: () => calls.push("cancel"),
				...options,
			});
			return null;
		}
		html(Probe);
		globalThis.window = new EventTarget();
		for (const [type, clientX = 0, clientY = 0] of steps) {
			if (type === "Second") window.dispatchEvent(new Event("pointerdown"));
			else
				press[`onPointer${type}`]?.({
					isPrimary: true,
					button: 0,
					pointerId: 7,
					pointerType,
					clientX,
					clientY,
					currentTarget: { setPointerCapture() {} },
				}) ??
					(type === "Lost" && press.onLostPointerCapture({ pointerId: 7 }));
		}
		delete globalThis.window;
		return calls.join(" ");
	};
	assert.equal(play([["Down"], ["Up", 2, 3]]), "up");
	assert.equal(play([["Down"], ["Move", 9, 2], ["Up", 9, 40]]), "drag up");
	// A swipe at the end of the page can finish without a pointercancel.
	assert.equal(play([["Down"], ["Move", 6, -80], ["Up", 6, -80]]), "cancel");
	assert.equal(play([["Down"], ["Second"], ["Move", 30], ["Up"]]), "cancel");
	assert.equal(play([["Down"], ["Lost"], ["Up"]]), "cancel");
	assert.equal(play([["Down"], ["Up"], ["Lost"]]), "up");
	// Nothing scrolls under a mouse button, so any direction will do.
	assert.equal(play([["Down"], ["Move", 6, 80], ["Up"]], "mouse"), "drag up");
	const down = [["Down"], ["Move", 0, 80], ["Up", 0, 80]];
	assert.equal(play(down, "mouse"), "up");
	assert.equal(play(down, "mouse", { anyDirection: true }), "drag up");
	assert.equal(play(down, "touch", { anyDirection: true }), "cancel");
	// A second finger leaves a drag alone, unless the choice would outlive it.
	const joined = [["Down"], ["Move", 9], ["Second"], ["Move", 30], ["Up"]];
	assert.equal(play(joined), "drag drag up");
	assert.equal(play(joined, "touch", { fragile: true }), "drag cancel cancel");
	const late = [["Down"], ["Move", 9], ["Up"], ["Second"]];
	assert.equal(play(late, "touch", { fragile: true }), "drag up");
});

test("each of several points is a named slider in its place", () => {
	const markup = html(interaction.DragPoints, {
		frame,
		y: 5,
		values: [1, 1, 3],
		name: (i) => `Point ${i + 1}`,
		color: "red",
		min: 0,
		max: 3,
		step: 0.01,
		onChange: () => {},
	});
	assert.equal(markup.match(/size-11/g).length, 3);
	assert.equal(markup.match(/left:52\.5%;top:45%/g).length, 2);
	assert.match(markup, /aria-label="Point 3"[^>]*value="3"/);
	assert.match(markup, /touch-pan-y touch-pinch-zoom/);
});

test("a drag to the right brings the near side with it, and tilt has limits", () => {
	const { turned, wrap } = rotation;
	assert.deepEqual([wrap(-5), wrap(360), wrap(725)], [355, 0, 5]);
	const view = { angle: 3, tilt: 29 };
	assert.deepEqual(turned(view, 5, 0), { angle: 358, tilt: 29 });
	assert.deepEqual(turned(view, 0, 5), { angle: 3, tilt: 34 });
	assert.equal(turned(view, 0, 900).tilt, 78);
	assert.equal(turned(view, 0, -900).tilt, 8);
	// Turning by itself must leave the tilt alone, whatever it is.
	assert.equal(turned({ angle: 0, tilt: 90 }, 5, 0).tilt, 90);
});

test("arrow keys turn and tilt a drawing, or only turn one with a fixed tilt", () => {
	const press = (key, fixedTilt = false, shiftKey = false) =>
		rotation.keyTurn({ key, shiftKey }, fixedTilt);
	assert.deepEqual(press("ArrowRight"), [5, 0]);
	assert.deepEqual(press("ArrowLeft", false, true), [-1, 0]);
	assert.deepEqual(press("ArrowDown"), [0, 5]);
	assert.deepEqual(press("ArrowUp"), [0, -5]);
	assert.deepEqual(press("ArrowUp", true), [5, 0]);
	assert.deepEqual(press("ArrowDown", true, true), [-1, 0]);
	for (const key of ["Home", "Tab", "a", " "]) assert.equal(press(key), null);
});

test("a drawing that turns has a name, keys and a button that says what it does", () => {
	const held = (options, change = {}) => {
		let state;
		html(function Probe() {
			state = rotation.useRotation({ initialAngle: 32, ...options });
			return null;
		});
		return { ...state, ...change };
	};
	const handle = (value) =>
		html(rotation.RotationHandle, { rotation: value, name: "Rotate the bowl" });
	const still = handle(held({ initialTilt: 29 }));
	assert.match(still, /type="range" aria-label="Rotate the bowl"/);
	assert.match(
		still,
		/aria-valuetext="Turned 0 degrees right, tilted 29 degrees"/,
	);
	assert.match(still, /touch-pan-y touch-pinch-zoom/);
	const left = handle(held({ fixedTilt: true }, { angle: 42.4 }));
	assert.match(left, /aria-valuetext="Turned 10 degrees left".*value="-10"/);
	// While it turns, a focused range must not be read out at every step.
	const moving = handle(held({}, { angle: 90, playing: true }));
	assert.match(moving, /aria-valuetext="Turning by itself".*value="0"/);

	const controls = (playing) =>
		html(rotation.RotationControls, { rotation: held({}, { playing }) });
	assert.match(controls(true), /<\/svg>Pause rotation<\/button>/);
	assert.match(controls(false), /<\/svg>Resume rotation<\/button>/);
	assert.match(controls(true), /aria-label="Reset view"/);
	assert.equal(controls(true).match(/\sh-11\s/g).length, 2);
});

test("a figure's caption and links set their maths", () => {
	const figure = html(frames.FigureFrame, {
		number: 2,
		title: "Steps",
		resetLabel: "Reset steps",
		reset: () => {},
		caption: "After $3$ steps.",
		next: { label: "See figure $3$", target: 3 },
	});
	assert.match(figure, /id="figure-2-heading"/);
	assert.equal(figure.match(/class="katex"/g).length, 3);
	assert.ok(!figure.includes("$"));
	const nav = (labels) =>
		html(links.FigureLinks, { labels, sketches: labels.map(() => null) });
	assert.match(nav([["Long name", "Short"], ["B"], ["C"]]), /grid-cols-3/);
	assert.match(nav([["A"], ["B"], ["C"], ["D"], ["E"]]), /grid-cols-5/);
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
