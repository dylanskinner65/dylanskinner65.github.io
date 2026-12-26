import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { type Line, predict, sample } from "@/registry/linear/model";
import { ink, paper } from "@/registry/visualization/colors";
import { Plot } from "@/registry/visualization/plot";
import { PlotLabel } from "@/registry/visualization/plot-label";
import {
	type Frame,
	isNarrow,
	linePath,
	type XY,
} from "@/registry/visualization/scale";

/** The article's 50 points. `children` draws under them. */
export function Scatter({
	top,
	ticks,
	bottom,
	height,
	label,
	pick,
	overlay,
	color = () => ink,
	opacity = () => 0.82,
	children,
}: {
	top: number;
	bottom: number;
	ticks: number[];
	height: readonly [number, number];
	label: string;
	pick?: (point: XY) => void;
	overlay?: (frame: Frame) => ReactNode;
	color?: (index: number) => string;
	opacity?: (index: number) => number;
	children: (frame: Frame) => ReactNode;
}) {
	return (
		<Plot
			// The space past 0 and 10 keeps the end handles off the tick labels.
			x={{ domain: [-0.4, 10.4], ticks: [0, 2, 4, 6, 8, 10] }}
			y={{ domain: [bottom, top], ticks }}
			margin={{ left: 31, right: 24, top: 20, bottom: 28 }}
			height={height}
			label={label}
			pick={pick}
			overlay={(frame) => (
				<>
					<PlotLabel
						frame={frame}
						x={frame.left - 6}
						y={9}
						anchor="end"
						color={ink}
					>
						y
					</PlotLabel>
					<PlotLabel
						frame={frame}
						x={frame.right + 12}
						y={frame.y(0)}
						color={ink}
					>
						x
					</PlotLabel>
					{overlay?.(frame)}
				</>
			)}
		>
			{(frame) => (
				<>
					{children(frame)}
					{sample.map(({ x, y }, i) => (
						<circle
							key={x}
							cx={frame.x(x)}
							cy={frame.y(y)}
							r={isNarrow(frame.width) ? 3.4 : 4.1}
							fill={color(i)}
							fillOpacity={opacity(i)}
							stroke={paper}
							strokeWidth={0.9}
						/>
					))}
				</>
			)}
		</Plot>
	);
}

export function FitLine({
	frame,
	line,
	color,
	width = 2.8,
	dash,
}: {
	frame: Frame;
	line: Line;
	color: string;
	width?: number;
	dash?: string;
}) {
	return (
		<path
			d={linePath(
				[0, 10].map((x) => ({ x: frame.x(x), y: frame.y(predict(line, x)) })),
			)}
			stroke={color}
			strokeWidth={width}
			strokeDasharray={dash}
		/>
	);
}

/** One button beside a line that says what else the reader can do. */
export function Action({
	hint,
	name,
	act,
}: {
	hint: string;
	name: string;
	act: () => void;
}) {
	return (
		<div className="mt-1 flex items-center justify-between gap-3 text-xs text-muted-foreground @xs:text-sm">
			{hint}
			<Button type="button" className="h-11 text-xs @xs:text-sm" onClick={act}>
				{name}
			</Button>
		</div>
	);
}

/** The first, bold sentence of a caption. */
export const Lead = ({ children }: { children: ReactNode }) => (
	<strong className="font-semibold text-foreground">{children}</strong>
);
