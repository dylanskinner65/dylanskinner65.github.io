import type { ReactNode } from "react";
import { pencil, rule } from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";
import { usePlotPointer } from "@/registry/visualization/interaction";
import { PlotLabel } from "@/registry/visualization/plot-label";
import {
	type Frame,
	isNarrow,
	type Margin,
	plotFrame,
	type Range,
	type XY,
} from "@/registry/visualization/scale";

type Ticks = { frame: Frame; x?: readonly number[]; y?: readonly number[] };

/** Dashed rules at the ticks. The horizontal rule at zero is solid. */
export function GridLines({
	frame: { left, right, top, bottom, x, y },
	x: across = [],
	y: up = [],
}: Ticks) {
	return (
		<>
			{up.map((v) => (
				<path
					key={v}
					d={`M${left} ${y(v)}H${right}`}
					stroke={v === 0 ? pencil : rule}
					strokeDasharray={v === 0 ? undefined : "3 4"}
				/>
			))}
			{across.map((v) => (
				<path
					key={v}
					d={`M${x(v)} ${top}V${bottom}`}
					stroke={rule}
					strokeDasharray="3 5"
				/>
			))}
		</>
	);
}

/** The numbers along both axes, set in KaTeX. HTML, so it goes in the overlay. */
export function TickLabels({
	frame,
	x: across = [],
	y: up = [],
	gap = 0,
	formatX = String,
	formatY = String,
}: Ticks & {
	/** Extra room under the horizontal axis, for marks drawn along it. */
	gap?: number;
	formatX?: (v: number) => string;
	formatY?: (v: number) => string;
}) {
	const size = isNarrow(frame.width) ? 12 : 14;
	return (
		<>
			{across.map((v) => (
				<PlotLabel
					key={v}
					frame={frame}
					x={frame.x(v)}
					y={frame.bottom + 13 + gap}
					size={size}
				>
					{formatX(v)}
				</PlotLabel>
			))}
			{up.map((v) => (
				<PlotLabel
					key={v}
					frame={frame}
					x={frame.left - 6}
					y={frame.y(v)}
					anchor="end"
					size={size}
				>
					{formatY(v)}
				</PlotLabel>
			))}
		</>
	);
}

type Axis = {
	domain: Range;
	ticks: readonly number[];
	/** Tick text as KaTeX, such as (v) => `${v}\\%`. */
	format?: (v: number) => string;
};

/**
 * A measured plot with axes. `children` draws SVG marks over the grid and
 * `overlay` adds HTML: PlotLabel, PlotTooltip, DragHandle or Inspector.
 */
export function Plot({
	x,
	y,
	label,
	height = [231, 272],
	margin,
	max,
	pick,
	hover,
	overlay,
	children,
}: {
	/** `gap` moves the numbers down to make room for marks along the axis. */
	x: Axis & { title?: string; gap?: number };
	y: Axis;
	label: string;
	/**
	 * Below and above the 460px breakpoint, or from the measured width when both
	 * axes need the same scale.
	 */
	height?:
		| readonly [narrow: number, wide: number]
		| ((width: number) => number);
	margin?: Partial<Margin>;
	max?: number;
	/** Press, tap or drag. Pair it with a control that sets the same value. */
	pick?: (point: XY) => void;
	/** Mouse position with no button held, then null when it leaves. */
	hover?: (point: XY | null) => void;
	overlay?: (frame: Frame) => ReactNode;
	children: (frame: Frame) => ReactNode;
}) {
	return (
		<Canvas max={max}>
			{(width) => {
				const frame = plotFrame({
					width,
					height:
						typeof height === "function"
							? height(width)
							: height[isNarrow(width) ? 0 : 1],
					margin,
					x: x.domain,
					y: y.domain,
				});
				return (
					<Surface frame={frame} pick={pick} hover={hover}>
						<Drawing width={width} height={frame.height} label={label}>
							<GridLines frame={frame} x={x.ticks} y={y.ticks} />
							{x.title && (
								<Label
									x={(frame.left + frame.right) / 2}
									y={frame.height - 8}
									color={pencil}
								>
									{x.title}
								</Label>
							)}
							{children(frame)}
						</Drawing>
						<TickLabels
							frame={frame}
							x={x.ticks}
							y={y.ticks}
							gap={x.gap}
							formatX={x.format}
							formatY={y.format}
						/>
						{overlay?.(frame)}
					</Surface>
				);
			}}
		</Canvas>
	);
}

/** The box that the drawing fills and that every overlay is placed against. */
function Surface({
	frame,
	pick,
	hover,
	children,
}: {
	frame: Frame;
	pick?: (point: XY) => void;
	hover?: (point: XY | null) => void;
	children: ReactNode;
}) {
	return (
		<div
			className={`relative has-[>input:focus-visible]:outline-2 has-[>input:focus-visible]:outline-ring ${pick ? "cursor-ew-resize touch-pan-y touch-pinch-zoom select-none" : ""}`}
			{...usePlotPointer(frame, pick, hover)}
		>
			{children}
		</div>
	);
}
