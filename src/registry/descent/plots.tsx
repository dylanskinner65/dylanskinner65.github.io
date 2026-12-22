import { RotateCcw } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { METHODS, type Point, STEPS } from "@/registry/descent/model";
import { contours, surface, type XY } from "@/registry/descent/terrain";

const colors = ["var(--foreground)", "var(--primary)", "var(--illustration-3)"];
const patterns = ["6 5", undefined, "2 5"];
const paper = "var(--background)";
const initialAngle = 197;

export function Swatch({ index }: { index: number }) {
	return (
		<svg aria-hidden="true" width="22" height="8">
			<path
				d="M1 4H21"
				stroke={colors[index]}
				strokeDasharray={patterns[index]}
				strokeWidth={3}
				strokeLinecap="round"
			/>
		</svg>
	);
}

interface Props {
	paths: Point[][];
	step: number;
	hidden: number[];
	width: number;
}

function line(points: XY[]) {
	return points.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
}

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
	const single = points.length === 1;
	return (
		<>
			{points.map((path, i) => {
				if (hidden.includes(i)) return null;
				const shown = line(path.slice(0, step + 1));
				return (
					<g
						key={METHODS[i]}
						stroke={single ? colors[1] : colors[i]}
						strokeDasharray={single ? undefined : patterns[i]}
						strokeWidth={loss ? 2.4 : 3}
						strokeLinecap="round"
						strokeLinejoin="round"
						fill="none"
					>
						{loss ? (
							<polyline opacity=".2" points={line(path)} />
						) : (
							<polyline points={shown} stroke={paper} strokeWidth="5.5" />
						)}
						<polyline points={shown} />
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
						fill={single ? colors[1] : colors[i]}
						stroke={paper}
						strokeWidth="1.6"
					/>
				),
			)}
		</>
	);
}

export function Landscape({
	paths,
	step,
	hidden,
	width,
	tilted,
}: { tilted: boolean } & Props) {
	const [angle, setAngle] = useState(initialAngle);
	const drag = useRef<{ x: number; angle: number } | null>(null);
	const ref = useRef<HTMLCanvasElement>(null);
	const small = width < 500;
	const height = Math.round(
		Math.max(218, Math.min(paths.length === 1 ? 360 : 342, width * 0.68)),
	);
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
	const left = terrain.project({ x: -19, y: 29, value: 0 }),
		right = terrain.project({ x: 8, y: 31, value: 0 });
	const labelX = Math.max(
		39,
		Math.min(
			width - 39,
			end.x + (end.x > width * 0.58 ? 1 : -1) * (small ? 42 : 68),
		),
	);
	const labelY = Math.min(
		height - 14,
		end.y + (!tilted || end.y < height * 0.28 ? 36 : -38),
	);
	return (
		<div
			className="relative has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-ring"
			style={{ height }}
		>
			<canvas
				ref={ref}
				onPointerDown={(e) => {
					if (!tilted || !e.isPrimary) return;
					e.preventDefault();

					drag.current = { x: e.clientX, angle };
					e.currentTarget.setPointerCapture(e.pointerId);
				}}
				onPointerMove={(e) => {
					if (!drag.current || !e.isPrimary) return;
					const delta = ((e.clientX - drag.current.x) * 300) / width;
					setAngle((Math.round(drag.current.angle - delta) + 3600) % 360);
				}}
				onLostPointerCapture={() => {
					drag.current = null;
				}}
				className={`block size-full text-[var(--illustration-3)] ${tilted ? "cursor-grab touch-pan-y active:cursor-grabbing" : ""}`}
			/>
			<svg
				className="pointer-events-none absolute inset-0 size-full"
				viewBox={`0 0 ${width} ${height}`}
				role="img"
				aria-label={
					tilted
						? "Gradient descent on a two-valley surface"
						: "Optimization paths on a contour map of the two valleys"
				}
			>
				<title>{tilted ? "Surface" : "Contours"}</title>
				<g
					textAnchor="middle"
					fill="var(--foreground)"
					fontSize={small ? 12 : 14}
					fontWeight={550}
					stroke={paper}
					strokeWidth="4"
					strokeLinejoin="round"
					paintOrder="stroke"
				>
					{!tilted && (
						<>
							<text x={left.x} y={left.y}>
								Shallower valley
							</text>
							<text x={right.x} y={right.y}>
								Deeper valley
							</text>
						</>
					)}
					{Math.hypot(start.x - end.x, start.y - end.y) > 30 && (
						<text
							x={tilted ? start.x + (start.x > width - 68 ? -34 : 34) : start.x}
							y={Math.min(height - 5, start.y + (tilted ? 6 : 23))}
						>
							Start
						</text>
					)}
					{single && (
						<>
							<path
								d={`M${end.x} ${end.y}L${labelX} ${labelY + (labelY > end.y ? -14 : 8)}`}
								stroke="var(--primary)"
								strokeWidth="1.4"
							/>
							<text x={labelX} y={labelY} fill="var(--primary)">
								Step {step}
							</text>
						</>
					)}
				</g>
				<circle
					cx={start.x}
					cy={start.y}
					r="5"
					fill={colors[0]}
					stroke={paper}
					strokeWidth="2"
				/>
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
									fill={colors[1]}
									stroke={paper}
								/>
							) : null,
						)}
			</svg>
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

export function LossPlot({ paths, width, step, hidden }: Props) {
	const height = width < 500 ? 118 : 156;
	const x = (i: number) => 30 + ((width - 48) * i) / STEPS;
	const y = (value: number) => 10 + ((height - 36) * (2.5 - value)) / 10;
	const points = paths.map((path) =>
		path.map((p, i) => ({ x: x(i), y: y(p.value) })),
	);
	return (
		<div className="border-t pt-3">
			<div className="flex items-baseline justify-between gap-2">
				<span className="font-serif text-xl italic">Function value</span>
				<span className="text-xs text-muted-foreground">
					By step · Lower is better
				</span>
			</div>
			<svg
				role="img"
				aria-label="Function value by step"
				className="my-2 block w-full font-mono text-xs text-muted-foreground"
				viewBox={`0 0 ${width} ${height}`}
			>
				<title>Function value over {STEPS} steps</title>
				{[2, -1, -4, -7].map((v) => (
					<g key={v}>
						<path stroke="var(--input)" d={`M30 ${y(v)}H${width - 18}`} />
						<text fill="currentColor" x="21" textAnchor="end" y={y(v) + 4}>
							{v}
						</text>
					</g>
				))}
				{[0, 45, 90, 135, 180].map((i) => (
					<text
						key={i}
						fill="currentColor"
						x={x(i)}
						y={height - 9}
						textAnchor="middle"
					>
						{i}
					</text>
				))}
				<path
					stroke="currentColor"
					strokeDasharray="2 3"
					d={`M${x(step)} 5V${height - 24}`}
				/>
				<Traces points={points} hidden={hidden} step={step} loss />
			</svg>
		</div>
	);
}
