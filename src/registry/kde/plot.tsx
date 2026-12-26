import type { ComponentProps } from "react";
import {
	type Bin,
	builderDomain,
	type Point,
	sampleDomain,
} from "@/registry/kde/model";
import sample from "@/registry/kde/sample.json";
import { pencil, purple } from "@/registry/visualization/colors";
import { Label } from "@/registry/visualization/drawing";
import { fmt } from "@/registry/visualization/format";
import { Plot } from "@/registry/visualization/plot";
import { type Frame, isNarrow, linePath } from "@/registry/visualization/scale";

function scaleTop(peak: number, counts: boolean) {
	const steps = counts ? 4 : 5;
	const units = counts
		? [10, 20, 25, 40, 50, 75, 100, 125, 150, 200, 250, 300]
		: [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 1];
	const unit = units.find((u) => u * steps >= peak) ?? Math.ceil(peak / steps);
	return Array.from({ length: steps + 1 }, (_, i) => i * unit);
}

/** Counts or density over the observed values, tall enough for `peak`. */
export function KdePlot({
	peak,
	counts = false,
	build = false,
	...plot
}: {
	peak: number;
	counts?: boolean;
	/** The five movable points instead of the sample. */
	build?: boolean;
} & Omit<ComponentProps<typeof Plot>, "x" | "y" | "margin">) {
	const ticks = scaleTop(Math.max(peak, counts ? 0 : 0.24), counts);
	return (
		<Plot
			{...plot}
			x={{
				domain: build ? builderDomain : sampleDomain,
				ticks: build ? [0, 2, 4, 6, 8, 10] : [-2, 0, 2, 4, 6, 8, 10, 12],
				// Room for the draggable points, or for a line per observation.
				gap: build ? 14 : 12,
			}}
			y={{
				domain: [0, ticks[ticks.length - 1]],
				ticks,
				format: counts ? undefined : (v) => (v ? fmt(v, 2) : "0"),
			}}
			margin={{ right: 10, bottom: build ? 40 : 38, left: 36 }}
		/>
	);
}

export function Bars({
	frame: { x, y, bottom },
	bins,
	of,
	selected,
	faint = false,
}: {
	frame: Frame;
	bins: Bin[];
	of: "count" | "density";
	selected?: number | null;
	/** Behind a curve. */
	faint?: boolean;
}) {
	return bins.map((bin, i) => (
		<rect
			key={bin.left}
			x={x(bin.left) + 0.6}
			y={y(bin[of])}
			width={Math.max(0.75, x(bin.right) - x(bin.left) - 1.2)}
			height={bottom - y(bin[of])}
			fill={purple}
			fillOpacity={faint ? 0.14 : i === selected ? 1 : 0.67}
			stroke={purple}
			strokeOpacity={faint ? 0.35 : 0.88}
			strokeWidth=".85"
		/>
	));
}

/** One short line under the axis for each observation. */
export function Rug({ frame: { x, bottom } }: { frame: Frame }) {
	return (
		<path
			d={sample.map((v) => `M${x(v).toFixed(2)} ${bottom + 4}v6`).join("")}
			stroke={pencil}
			strokeWidth=".8"
			opacity=".45"
		/>
	);
}

/** The estimate. The axis is named where the curve leaves room for it. */
export function Density({
	frame: { width, x, y, left, right, bottom },
	curve,
}: {
	frame: Frame;
	curve: Point[];
}) {
	const points = curve.map((p) => ({ x: x(p.x), y: y(p.y) }));
	const path = linePath(points);
	return (
		<>
			<path
				d={`${path}L${right} ${bottom}H${left}Z`}
				fill={purple}
				fillOpacity=".105"
			/>
			<path
				d={path}
				stroke={purple}
				strokeWidth={isNarrow(width) ? 2.6 : 3}
				strokeLinejoin="round"
				fill="none"
			/>
			{!points.some((p) => p.x < left + 64 && p.y < 36) && (
				<Label x={left + 4} y={24} anchor="start" color={pencil}>
					Density
				</Label>
			)}
		</>
	);
}
