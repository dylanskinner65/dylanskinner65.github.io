import { pencil, rule } from "@/registry/visualization/colors";
import { Label } from "@/registry/visualization/drawing";
import type { Frame } from "@/registry/visualization/scale";

type Ticks = { frame: Frame; x?: readonly number[]; y?: readonly number[] };

/**
 * The rules behind a plot: dashed at the ticks, solid at `baseline`. It draws
 * the same lines as GridLines, without loading KaTeX.
 */
export function Grid({
	frame: { left, right, top, bottom, x, y },
	x: across = [],
	y: up = [],
	baseline = 0,
}: Ticks & { baseline?: number }) {
	return (
		<>
			{across.map((v) => (
				<path
					key={v}
					d={`M${x(v)} ${top}V${bottom}`}
					stroke={rule}
					strokeDasharray="3 5"
				/>
			))}
			{up.map((v) => (
				<path
					key={v}
					d={`M${left} ${y(v)}H${right}`}
					stroke={v === baseline ? pencil : rule}
					strokeDasharray={v === baseline ? undefined : "3 4"}
				/>
			))}
		</>
	);
}

/**
 * Tick values as SVG text, for dashboards and other charts without maths. The
 * numbers sit left of the plot, or against the right edge of the drawing.
 */
export function Ticks({
	frame,
	x: across = [],
	y: up = [],
	formatX = String,
	formatY = String,
	side = "left",
	mono,
}: Ticks & {
	formatX?: (v: number) => string;
	formatY?: (v: number) => string;
	side?: "left" | "right";
	mono?: boolean;
}) {
	const text = { size: 12, weight: 400, color: pencil, mono };
	return (
		<>
			{across.map((v) => (
				<Label key={v} x={frame.x(v)} y={frame.bottom + 16} {...text}>
					{formatX(v)}
				</Label>
			))}
			{up.map((v) => (
				<Label
					key={v}
					x={side === "left" ? frame.left - 8 : frame.width}
					y={frame.y(v)}
					anchor="end"
					{...text}
				>
					{formatY(v)}
				</Label>
			))}
		</>
	);
}
