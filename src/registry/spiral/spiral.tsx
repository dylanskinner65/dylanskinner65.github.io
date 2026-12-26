import {
	type KeyboardEvent,
	type PointerEvent,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { FigureFrame } from "@/registry/figure-frame";
import {
	between,
	COUNT,
	inView,
	limit,
	MAX_ZOOM,
	nearest,
	pattern,
	points,
	primes,
	unit,
	type View,
	viewFrame,
	whole,
} from "@/registry/spiral/model";
import { blue, ink, pencil } from "@/registry/visualization/colors";
import { Options, Readouts, Slider } from "@/registry/visualization/controls";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";
import {
	calm,
	dataPoint,
	Inspector,
	usePress,
} from "@/registry/visualization/interaction";
import { MathText } from "@/registry/visualization/math-text";
import { PlotTooltip } from "@/registry/visualization/plot-label";
import { clamp, isNarrow } from "@/registry/visualization/scale";

export type SpiralView = "primes";

const original = "/media/blog/prime-spiral/prime-spiral-graph.html";
const stops: [name: string, zoom: number][] = [
	["All primes", 0],
	["$20$ spirals", 2],
	["Center", MAX_ZOOM],
];
const pan: Record<string, [number, number]> = {
	ArrowLeft: [-1, 0],
	ArrowRight: [1, 0],
	ArrowUp: [0, 1],
	ArrowDown: [0, -1],
};
const count = (n: number) => n.toLocaleString("en-US");
/** A whole number in KaTeX, without a space after each comma. */
const tex = (n: number) => count(n).replaceAll(",", "{,}");
const times = (zoom: number) => {
	const n = Number((10 ** zoom).toPrecision(2));
	return n < 1000 ? `${n}\\times` : `${n / 1000}\\text{k}\\times`;
};
/** Where a prime is, as the original graph's hover says it. */
const place = (i: number) =>
	[points[i].x, points[i].y].map((v) =>
		v.toFixed(Math.abs(v) < 100 ? 2 : 0).replace(/^-(0(\.0+)?)$/, "$1"),
	);

export default function Spiral(_: { view: SpiralView }) {
	const [view, setView] = useState(whole);
	// Where a zoom is heading. The buttons show it before the view gets there.
	const [goal, setGoal] = useState<View | null>(null);
	const [selected, select] = useState<number | null>(null);
	const [empty, setEmpty] = useState(false);
	const from = useRef(view);

	useEffect(() => {
		if (!goal) return;
		const start = performance.now(),
			time = 500 + 250 * Math.abs(goal.zoom - from.current.zoom);
		let id = requestAnimationFrame(function move(now) {
			const t = clamp((now - start) / time, 0, 1);
			setView(between(from.current, goal, t * t * (3 - 2 * t)));
			if (t < 1) id = requestAnimationFrame(move);
			else setGoal(null);
		});
		return () => cancelAnimationFrame(id);
	}, [goal]);

	function show(next: View) {
		setGoal(null);
		setView(limit(next));
	}
	function zoomTo(zoom: number) {
		const next = { ...whole, zoom };
		if (calm()) return show(next);
		from.current = view;
		setGoal(next);
	}
	const { x, y, zoom } = goal ?? view;
	// A zoom can cross a gap on its way, which isn't worth a word.
	const lost = empty && !goal;
	return (
		<FigureFrame
			number={1}
			title="Prime spiral"
			resetLabel="Reset prime spiral"
			reset={() => {
				show(whole);
				select(null);
			}}
			announce={!goal}
			caption={`The first $${tex(COUNT)}$ primes. Each prime $p$ sits $p$ units from the center, at an angle of $p$ radians. ${pattern(zoom, lost)}`}
			details={
				<>
					<p className="mt-1.5 text-pretty">
						Drag to move once you’re zoomed in, or hold Shift and use the arrow
						keys. Select a dot to see its prime.
					</p>
					<a
						href={original}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex min-h-11 items-center font-medium text-primary hover:underline"
					>
						Open the original Plotly graph
					</a>
				</>
			}
		>
			<Options
				label="Zoom to"
				names={stops.map(([name]) => name)}
				active={x || y ? -1 : stops.findIndex(([, z]) => z === zoom)}
				select={(i) => zoomTo(stops[i][1])}
			/>
			<Canvas>
				{(width) => (
					<Primes
						width={width}
						view={view}
						show={show}
						selected={selected}
						select={select}
						setEmpty={setEmpty}
						lost={lost}
					/>
				)}
			</Canvas>
			<Slider
				label="Zoom"
				value={view.zoom}
				max={MAX_ZOOM}
				step={0.01}
				format={times}
				valueText={`${count(Number((10 ** view.zoom).toPrecision(2)))} times`}
				onChange={(zoom) => show({ ...view, zoom })}
			/>
		</FigureFrame>
	);
}

/** The primes in view, painted on a canvas, with the selected one drawn over. */
function Primes({
	width,
	view,
	show,
	selected,
	select,
	setEmpty,
	lost,
}: {
	width: number;
	view: View;
	show: (view: View) => void;
	selected: number | null;
	select: (index: number | null) => void;
	/** Runs when the last prime leaves the view, or the first comes back. */
	setEmpty: (empty: boolean) => void;
	/** Whether to say that nothing is here. */
	lost: boolean;
}) {
	const ref = useRef<HTMLCanvasElement>(null);
	const height = Math.round(clamp(width * 0.8, 260, 520));
	const size = useMemo(() => ({ width, height }), [width, height]);
	const shown = useMemo(() => inView(view, size), [view, size]);
	const frame = viewFrame(view, size);
	const step = unit(view, size);
	const empty = shown.length === 0;
	// Before the paint, so the caption never lags behind the drawing.
	useLayoutEffect(() => setEmpty(empty), [empty, setEmpty]);

	useLayoutEffect(() => {
		const el = ref.current,
			ctx = el?.getContext("2d");
		if (!el || !ctx) return;
		const { x, y } = viewFrame(view, size);
		// The original's dots are 1px. They grow as they spread out.
		const r = 0.6 + 0.65 * view.zoom;
		const paint = () => {
			const ratio = Math.min(devicePixelRatio, 2);
			el.width = Math.round(size.width * ratio);
			el.height = Math.round(size.height * ratio);
			ctx.scale(ratio, ratio);
			ctx.fillStyle = getComputedStyle(el).color;
			ctx.globalAlpha = 0.89;
			ctx.beginPath();
			for (const i of shown) {
				const px = x(points[i].x),
					py = y(points[i].y);
				if (r < 1) ctx.rect(px - r, py - r, 2 * r, 2 * r);
				else {
					ctx.moveTo(px + r, py);
					ctx.arc(px, py, r, 0, 2 * Math.PI);
				}
			}
			ctx.fill();
		};
		paint();
		// The attribute changes after layout, and the ink follows it.
		const observer = new MutationObserver(paint);
		observer.observe(document.documentElement, {
			attributeFilter: ["data-theme"],
		});
		return () => observer.disconnect();
	}, [view, size, shown]);

	const inspector = (e: { currentTarget: HTMLElement }) =>
		e.currentTarget.querySelector<HTMLElement>(":scope > input:focus");
	const inspect = (e: PointerEvent<HTMLElement>, reach: number) =>
		select(nearest(dataPoint(e, e.currentTarget, frame), shown, reach * step));
	const press = usePress({
		anyDirection: true,
		down: (e) => ({ x: e.clientX, y: e.clientY, view, moved: false }),
		drag(e, held) {
			held.moved = true;
			const { width } = e.currentTarget.getBoundingClientRect();
			const scale = (unit(held.view, size) * size.width) / width;
			show({
				...held.view,
				x: held.view.x - (e.clientX - held.x) * scale,
				y: held.view.y + (e.clientY - held.y) * scale,
			});
		},
		up(e, held) {
			if (held.moved) return;
			// Its blur clears the selection, so do that before picking a new one.
			inspector(e)?.blur();
			inspect(e, 22);
		},
	});
	function onKeyDown(e: KeyboardEvent) {
		const way = pan[e.key];
		if (!way || !e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
		e.preventDefault();
		const far = (step * Math.min(width, height)) / 8;
		show({ ...view, x: view.x + way[0] * far, y: view.y + way[1] * far });
	}
	/** From the keys, which can pick a prime outside the view. */
	function follow(i: number | null) {
		select(i);
		if (i !== null && !shown.includes(i)) show({ ...view, ...points[i] });
	}
	const at = selected !== null && shown.includes(selected) ? selected : null;
	const spot = at !== null && {
		x: frame.x(points[at].x),
		y: frame.y(points[at].y),
	};
	return (
		<>
			<fieldset
				aria-label="Spiral"
				className={`relative min-w-0 touch-pan-y touch-pinch-zoom select-none rounded-sm has-[>input:focus-visible]:outline-2 has-[>input:focus-visible]:outline-ring ${view.zoom > 0 ? "cursor-grab active:cursor-grabbing" : ""}`}
				style={{ height }}
				onKeyDown={onKeyDown}
				{...press}
				onPointerMove={(e) => {
					if (e.pointerType === "mouse" && !e.buttons && !inspector(e))
						inspect(e, 12);
					press.onPointerMove(e);
				}}
				onPointerLeave={(e) => {
					if (e.pointerType === "mouse" && !inspector(e)) select(null);
				}}
			>
				<canvas
					ref={ref}
					className="absolute inset-0 size-full"
					style={{ color: blue }}
				/>
				<Drawing
					{...size}
					label={`${empty ? "None" : count(shown.length)} of the first ${count(COUNT)} primes, each at a radius and an angle equal to the prime.${at === null ? "" : ` Prime ${count(primes[at])} is selected.`}`}
				>
					{lost && (
						<Label x={width / 2} y={height / 2} color={pencil}>
							No primes here. Zoom out or reset.
						</Label>
					)}
					{spot && (
						<circle
							cx={spot.x}
							cy={spot.y}
							r={6}
							fill={blue}
							stroke={ink}
							strokeWidth={2}
						/>
					)}
				</Drawing>
				<Inspector
					name="Inspect a prime"
					count={COUNT}
					index={selected}
					select={follow}
					valueText={(i) => {
						const [x, y] = place(i);
						return `Prime ${count(primes[i])}, at x ${x}, y ${y}`;
					}}
				/>
				{at !== null && spot && (
					<PlotTooltip frame={frame} {...spot}>
						<MathText>{`Prime $${tex(primes[at])}$ · $(${place(at).join(",\\,")})$`}</MathText>
					</PlotTooltip>
				)}
			</fieldset>
			<Readouts
				items={[
					["Primes in view", tex(shown.length), blue],
					[
						"Width of view",
						tex(Number((step * width).toPrecision(isNarrow(width) ? 2 : 3))),
						ink,
					],
				]}
			/>
		</>
	);
}
