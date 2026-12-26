import { RotateCcw } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { METHODS, type Point, STEPS } from "@/registry/descent/model";
import { contours, surface } from "@/registry/descent/terrain";
import {
	blue,
	green,
	ink,
	paper,
	pencil,
} from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";
import { usePress } from "@/registry/visualization/interaction";
import { Plot } from "@/registry/visualization/plot";
import { MathLabel } from "@/registry/visualization/plot-label";
import {
	clamp,
	isNarrow,
	linePath,
	snap,
	type XY,
} from "@/registry/visualization/scale";

/** One line per method, each with its own dash. The marks match in the key. */
export const styles = [
	{ color: ink, mark: "dash", dash: "6 5" },
	{ color: blue, mark: undefined, dash: undefined },
	{ color: green, mark: "dots", dash: "2 5" },
] as const;
const initialAngle = 197;

type Props = {
	paths: Point[][];
	step: number;
	hidden: number[];
};

function Traces({
	points,
	step,
	hidden,
	loss = false,
}: {
	points: XY[][];
	step: number;
	hidden: number[];
	loss?: boolean;
}) {
	// A single path has nothing to tell apart, so it gets the solid line.
	const single = points.length === 1;
	const style = (i: number) => styles[single ? 1 : i];
	return (
		<>
			{points.map((path, i) => {
				if (hidden.includes(i)) return null;
				const shown = linePath(path.slice(0, step + 1));
				return (
					<g
						key={METHODS[i]}
						stroke={style(i).color}
						strokeDasharray={style(i).dash}
						strokeWidth={loss ? 2.4 : 3}
						strokeLinecap="round"
						strokeLinejoin="round"
						fill="none"
					>
						{loss ? (
							<path opacity=".2" d={linePath(path)} />
						) : (
							<path d={shown} stroke={paper} strokeWidth="5.5" />
						)}
						<path d={shown} />
					</g>
				);
			})}
			{points.map((path, i) =>
				hidden.includes(i) ? null : (
					<circle
						key={METHODS[i]}
						cx={path[step].x}
						cy={path[step].y}
						r={(loss ? 6 : 7) - i * 1.7}
						fill={style(i).color}
						stroke={paper}
						strokeWidth="1.6"
					/>
				),
			)}
		</>
	);
}

export function Landscape(props: Props & { tilted: boolean }) {
	return <Canvas>{(width) => <Terrain {...props} width={width} />}</Canvas>;
}

/** The two valleys, painted on a canvas, with the paths drawn over them. */
function Terrain({
	paths,
	step,
	hidden,
	width,
	tilted,
}: Props & { tilted: boolean; width: number }) {
	const [angle, setAngle] = useState(initialAngle);
	const ref = useRef<HTMLCanvasElement>(null);
	const small = isNarrow(width);
	const height = Math.round(
		clamp(width * 0.68, 218, paths.length === 1 ? 360 : 342),
	);
	const press = usePress({
		down: (e) => (tilted ? { x: e.clientX, angle } : null),
		drag(e, from) {
			const { width } = e.currentTarget.getBoundingClientRect();
			const turned = ((e.clientX - from.x) * 300) / width;
			setAngle((Math.round(from.angle - turned) + 3600) % 360);
		},
	});
	const terrain = useMemo(
		() =>
			tilted
				? surface(width, height, (angle * Math.PI) / 180)
				: contours(width, height),
		[tilted, width, height, angle],
	);
	useLayoutEffect(() => {
		const el = ref.current,
			ctx = el?.getContext("2d");
		if (!el || !ctx) return;
		const root = document.documentElement;
		const paint = () => {
			const ratio = Math.min(devicePixelRatio, 2);
			el.width = Math.round(width * ratio);
			el.height = Math.round(height * ratio);
			ctx.scale(ratio, ratio);
			terrain.paint(
				ctx,
				getComputedStyle(el).color,
				root.dataset.theme === "dark",
			);
		};
		paint();
		// ThemeProvider updates the root after layout. Read the new CSS ink
		// only once the attribute that controls it has changed.
		const observer = new MutationObserver(paint);
		observer.observe(root, { attributeFilter: ["data-theme"] });
		return () => observer.disconnect();
	}, [terrain, width, height]);
	const points = useMemo(
		() => paths.map((path) => path.map(terrain.project)),
		[paths, terrain],
	);
	const start = points[0][0],
		end = points[0][step];
	const single = paths.length === 1;
	const labelX = clamp(
		end.x + (end.x > width * 0.58 ? 1 : -1) * (small ? 42 : 68),
		39,
		width - 39,
	);
	const labelY = Math.min(
		height - 14,
		end.y + (!tilted || end.y < height * 0.28 ? 36 : -38),
	);
	const size = small ? 12 : 14;
	return (
		<div
			className="relative has-[>input:focus-visible]:outline-2 has-[>input:focus-visible]:outline-ring"
			style={{ height }}
		>
			<canvas
				ref={ref}
				className={`block size-full select-none ${tilted ? "cursor-grab touch-pan-y touch-pinch-zoom active:cursor-grabbing" : ""}`}
				style={{ color: green }}
				{...press}
			/>
			<div className="pointer-events-none absolute inset-0">
				<Drawing
					width={width}
					height={height}
					label={
						tilted
							? "Gradient descent on a two-valley surface"
							: "Optimization paths on a contour map of the two valleys"
					}
				>
					{!tilted &&
						(
							[
								["Shallower valley", -19, 29],
								["Deeper valley", 8, 31],
							] as const
						).map(([name, x, y]) => (
							<Label
								key={name}
								{...terrain.project({ x, y, value: 0 })}
								size={size}
								halo
							>
								{name}
							</Label>
						))}
					{Math.hypot(start.x - end.x, start.y - end.y) > 30 && (
						<Label
							x={tilted ? start.x + (start.x > width - 68 ? -34 : 34) : start.x}
							y={Math.min(height - 9, start.y + (tilted ? 2 : 19))}
							size={size}
							halo
						>
							Start
						</Label>
					)}
					<circle
						cx={start.x}
						cy={start.y}
						r="5"
						fill={ink}
						stroke={paper}
						strokeWidth="2"
					/>
					{single && (
						<>
							<path
								d={`M${end.x} ${end.y}L${labelX} ${labelY + (labelY > end.y ? -10 : 10)}`}
								stroke={blue}
								strokeWidth="1.4"
							/>
							<MathLabel x={labelX} y={labelY} size={size} color={blue} halo>
								{`Step $${step}$`}
							</MathLabel>
						</>
					)}
					<Traces points={points} step={step} hidden={hidden} />
					{single &&
						points[0]
							.slice(1, step)
							.map((p, i) =>
								(i + 1) % 6 === 0 && i < step - 3 ? (
									<circle
										key={`${p.x},${p.y}`}
										cx={p.x}
										cy={p.y}
										r={small ? 2 : 3}
										fill={blue}
										stroke={paper}
									/>
								) : null,
							)}
				</Drawing>
			</div>
			{tilted && (
				<>
					<input
						type="range"
						aria-label="Rotate surface"
						min={0}
						max={360}
						value={angle}
						aria-valuetext={`${angle} degrees`}
						onChange={(e) => setAngle(e.target.valueAsNumber)}
						className="sr-only"
					/>
					<Button
						type="button"
						size="icon-lg"
						variant="ghost"
						aria-label="Reset rotation"
						title="Reset rotation"
						className="absolute right-0 bottom-0 size-11"
						onClick={() => setAngle(initialAngle)}
					>
						<RotateCcw />
					</Button>
				</>
			)}
		</div>
	);
}

const steps = { min: 0, max: STEPS, step: 1 };

/** The value along every path. Pressing it moves to that step. */
export function LossPlot({
	paths,
	step,
	hidden,
	select,
}: Props & { select: (step: number) => void }) {
	return (
		<div className="border-t pt-3">
			<div className="mb-2 flex items-baseline justify-between gap-2">
				<span className="font-serif text-xl italic">Function value</span>
				<span className="text-xs text-muted-foreground">
					By step · Lower is better
				</span>
			</div>
			<Plot
				x={{ domain: [0, STEPS], ticks: [0, 45, 90, 135, 180] }}
				y={{ domain: [-7.5, 2.5], ticks: [2, -1, -4, -7] }}
				height={[118, 156]}
				margin={{ top: 10, right: 18, bottom: 26, left: 30 }}
				label={`Function value over ${STEPS} steps`}
				pick={(at) => select(snap(at.x, steps))}
			>
				{({ x, y, top, bottom }) => (
					<>
						<path
							stroke={pencil}
							strokeDasharray="2 3"
							d={`M${x(step)} ${top}V${bottom}`}
						/>
						<Traces
							points={paths.map((path) =>
								path.map((p, i) => ({ x: x(i), y: y(p.value) })),
							)}
							hidden={hidden}
							step={step}
							loss
						/>
					</>
				)}
			</Plot>
		</div>
	);
}
