import {
	type PointerEvent,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import {
	type Bin,
	builderDomain,
	type Domain,
	estimate,
	fixed,
	observation,
	type Point,
	sampleDomain,
} from "@/registry/kde/model";
import sample from "@/registry/kde/sample.json";

const ink = "var(--illustration-5)";
const pencil = "var(--muted-foreground)";

type PlotProps =
	| {
			view: "histogram";
			bins: Bin[];
			selected: number | null;
			select: (index: number | null) => void;
	  }
	| {
			view: "build";
			points: number[];
			bandwidth: number;
			move: (i: number, x: number) => void;
			curve: Point[];
	  }
	| { view: "bandwidth"; label: string; bins: Bin[]; curve: Point[] };

function scaleTop(peak: number, counts: boolean) {
	const ticks = counts ? 4 : 5;
	const units = counts
		? [10, 20, 25, 40, 50, 75, 100, 125, 150, 200, 250, 300]
		: [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 1];
	const unit = units.find((u) => u * ticks >= peak) ?? Math.ceil(peak / ticks);
	return { ticks, unit };
}

function coordinates(width: number, view: PlotProps["view"]) {
	const small = width < 495;
	const build = view === "build";
	const [min, max]: Domain = build ? builderDomain : sampleDomain;
	const height = small
		? build
			? 216
			: 227
		: Math.min(345, Math.round(232 + 0.15 * (width - 495)));
	const left = view === "histogram" ? 36 : small ? 37 : 44;
	const right = width - 10;
	const base = height - (build ? 44 : 38);
	const x = (v: number) => left + ((v - min) * (right - left)) / (max - min);
	function value(event: PointerEvent<SVGSVGElement>) {
		const rect = event.currentTarget.getBoundingClientRect();
		const px = ((event.clientX - rect.left) * width) / rect.width;
		return min + ((px - left) * (max - min)) / (right - left);
	}
	return { small, height, left, right, base, x, value };
}

export function Plot(props: PlotProps) {
	const ref = useRef<HTMLDivElement>(null);
	const inspector = useRef<HTMLInputElement>(null);
	const [width, setWidth] = useState(0);
	const [focused, setFocused] = useState<number | null>(null);
	const drag = useRef<{
		index: number;
		startX: number;
		startY: number;
		active: boolean;
	} | null>(null);
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		setWidth(el.clientWidth);
		const resize = new ResizeObserver(() => setWidth(el.clientWidth));
		resize.observe(el);
		return () => resize.disconnect();
	}, []);
	const { view } = props;
	const counts = view === "histogram";
	const { small, height, left, right, base, x, value } = useMemo(
		() => coordinates(width, view),
		[width, view],
	);
	const bins = props.view === "build" ? [] : props.bins;
	const curve = props.view === "histogram" ? [] : props.curve;
	const barValue = (bar: Bin) => (counts ? bar.count : bar.density);
	const peak = Math.max(
		...bins.map(barValue),
		...curve.map((p) => p.y),
		counts ? 0 : 0.24,
	);
	const { ticks, unit } = scaleTop(peak, counts);
	const y = (v: number) => base - (v * (base - 12)) / (ticks * unit);
	const line = (points: Point[], divisor = 1) =>
		points
			.map(
				(p, i) =>
					(i ? "L" : "M") +
					x(p.x).toFixed(2) +
					" " +
					y(p.y / divisor).toFixed(2),
			)
			.join("");
	const path = line(curve);
	const rug = useMemo(
		() =>
			view === "build"
				? ""
				: sample.map((v) => `M${x(v).toFixed(2)} ${base + 4}v6`).join(""),
		[base, x, view],
	);
	const labels =
		view === "build"
			? [0, 2, 4, 6, 8, 10]
			: small
				? [-3, 0, 3, 6, 9, 12]
				: [-2, 0, 2, 4, 6, 8, 10, 12];
	function inspect(e: PointerEvent<SVGSVGElement>) {
		if (props.view !== "histogram") return;
		const v = value(e);
		const i = bins.findIndex((bin) => v <= bin.right);
		props.select(i < 0 || v < bins[0].left ? null : i);
	}
	function start(e: PointerEvent<SVGSVGElement>) {
		if (!e.isPrimary || e.button !== 0) return;
		if (props.view === "histogram") {
			// Clear keyboard focus before setting the new pointer selection.
			inspector.current?.blur();
			inspect(e);
		}
		if (props.view !== "build") return;
		const v = value(e);
		const rect = e.currentTarget.getBoundingClientRect();
		if (Math.abs(e.clientY - rect.top - base) > 23) return;
		const points = props.points;
		const nearest = points.reduce(
			(best, p, i) =>
				Math.abs(p - v) <= Math.abs(points[best] - v) ? i : best,
			0,
		);
		if (Math.abs(x(v) - x(points[nearest])) > 22) return;
		drag.current = {
			index: nearest,
			startX: e.clientX,
			startY: e.clientY,
			active: false,
		};
		e.currentTarget.setPointerCapture(e.pointerId);
	}
	function update(e: PointerEvent<SVGSVGElement>) {
		if (!e.isPrimary) return;
		if (
			e.pointerType === "mouse" &&
			inspector.current !== document.activeElement
		)
			inspect(e);
		const gesture = drag.current;
		if (!gesture || props.view !== "build") return;
		if (!gesture.active) {
			const dx = Math.abs(e.clientX - gesture.startX);
			const dy = Math.abs(e.clientY - gesture.startY);
			if (dx < 4 || (e.pointerType === "touch" && dy > dx)) return;
			gesture.active = true;
		}
		props.move(gesture.index, observation(value(e)));
	}
	return (
		<div
			ref={ref}
			className="relative has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-ring"
			style={{ height }}
		>
			{width > 0 && (
				<svg
					viewBox={`0 0 ${width} ${height}`}
					role="img"
					aria-label={
						props.view === "histogram"
							? `Histogram of 1,200 observations in ${bins.length} bins. Use the inspect bin slider for counts.`
							: props.view === "build"
								? `Gaussian density estimate from ${props.points.length} observations at bandwidth ${props.bandwidth}. Dashed curves show individual contributions.`
								: props.label
					}
					className={`block size-full overflow-visible font-mono text-xs ${counts ? "cursor-crosshair" : view === "build" ? "touch-pan-y" : ""}`}
					onPointerDown={start}
					onPointerMove={update}
					onLostPointerCapture={() => {
						drag.current = null;
					}}
					onPointerLeave={(e) => {
						if (
							props.view === "histogram" &&
							e.pointerType === "mouse" &&
							inspector.current !== document.activeElement
						)
							props.select(null);
					}}
				>
					{Array.from({ length: ticks + 1 }, (_, i) => i * unit).map((v) => (
						<g key={v}>
							<path
								d={`M${left} ${y(v)}H${right}`}
								stroke={v ? "var(--input)" : pencil}
								strokeDasharray={v ? "2 4" : undefined}
							/>
							<text x={left - 7} y={y(v) + 4} fill={pencil} textAnchor="end">
								{v && !counts ? fixed(v) : v}
							</text>
						</g>
					))}
					{labels.map((v) => (
						<text
							key={v}
							x={x(v)}
							y={base + 29}
							textAnchor="middle"
							fill={pencil}
						>
							{String(v).replace("-", "−")}
						</text>
					))}
					{bins.map((bar, i) => (
						<rect
							key={bar.left}
							x={x(bar.left) + 0.6}
							y={y(barValue(bar))}
							width={Math.max(0.75, x(bar.right) - x(bar.left) - 1.2)}
							height={base - y(barValue(bar))}
							fill={ink}
							fillOpacity={
								props.view === "histogram"
									? i === props.selected
										? 1
										: 0.67
									: 0.14
							}
							stroke={ink}
							strokeOpacity={counts ? 0.88 : 0.35}
							strokeWidth=".85"
						/>
					))}
					{rug && (
						<path d={rug} stroke={pencil} strokeWidth=".8" opacity=".45" />
					)}
					{path && (
						<>
							<path
								d={`${path}L${right} ${base}H${left}Z`}
								fill={ink}
								fillOpacity=".105"
							/>
							{props.view === "build" &&
								props.points.map((point, i) => (
									// The index is the observation identity. Points move and are added or removed only at the end.
									<path
										// biome-ignore lint/suspicious/noArrayIndexKey: positions can coincide
										key={i}
										d={line(
											estimate(
												[point],
												props.bandwidth,
												"Gaussian",
												builderDomain,
												360,
											),
											props.points.length,
										)}
										stroke={pencil}
										strokeDasharray="4 3"
										strokeWidth="1.45"
										opacity=".8"
										fill="none"
									/>
								))}
							<path
								d={path}
								stroke={ink}
								strokeWidth={small ? 2.6 : 3}
								strokeLinejoin="round"
								fill="none"
							/>
							{!curve.some((p) => x(p.x) < left + 64 && y(p.y) < 34) && (
								<text x={left + 4} y={28} fill={pencil}>
									Density
								</text>
							)}
						</>
					)}
					{props.view === "build" && (
						<>
							<rect
								x={left}
								y={base - 21}
								width={right - left}
								height="44"
								fill="transparent"
								className="cursor-grab active:cursor-grabbing"
							/>
							{props.points.map((point, i) => (
								<circle
									// biome-ignore lint/suspicious/noArrayIndexKey: observations can overlap and move
									key={i}
									className="pointer-events-none"
									cx={x(point)}
									cy={base}
									r="6.5"
									fill="var(--primary)"
									stroke={
										focused === i ? "var(--foreground)" : "var(--background)"
									}
									strokeWidth={focused === i ? 3 : 2}
								/>
							))}
						</>
					)}
				</svg>
			)}
			{props.view === "build" &&
				props.points.map((p, i) => (
					<input
						// biome-ignore lint/suspicious/noArrayIndexKey: keep focus on the same observation as its value changes
						key={i}
						type="range"
						className="sr-only"
						aria-label={`Observation ${i + 1}`}
						min="0"
						max="10"
						step=".01"
						value={p}
						onKeyDown={(event) => {
							// Preserve native hundredths for Shift+Arrow, including after a drag.
							if (
								event.shiftKey ||
								event.altKey ||
								event.metaKey ||
								event.ctrlKey
							)
								return;
							const { key } = event;
							if (
								key !== "ArrowLeft" &&
								key !== "ArrowRight" &&
								key !== "ArrowUp" &&
								key !== "ArrowDown"
							)
								return;
							event.preventDefault();
							props.move(
								i,
								observation(
									p + (key === "ArrowRight" || key === "ArrowUp" ? 0.1 : -0.1),
								),
							);
						}}
						onFocus={() => setFocused(i)}
						onBlur={() => setFocused(null)}
						onChange={(e) => props.move(i, e.target.valueAsNumber)}
					/>
				))}
			{props.view === "histogram" && (
				<input
					type="range"
					ref={inspector}
					aria-label="Inspect bin"
					aria-valuetext={
						props.selected === null
							? undefined
							: `Bin ${props.selected + 1} of ${bins.length}, ${bins[props.selected].count} observations from ${fixed(bins[props.selected].left)} to ${fixed(bins[props.selected].right)}`
					}
					min="1"
					max={bins.length}
					step="1"
					value={(props.selected ?? 0) + 1}
					className="sr-only"
					onFocus={() => props.select(props.selected ?? 0)}
					onBlur={() => props.select(null)}
					onChange={(e) => props.select(e.target.valueAsNumber - 1)}
				/>
			)}
		</div>
	);
}
