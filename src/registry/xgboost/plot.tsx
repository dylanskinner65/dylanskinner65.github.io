import { paper } from "@/registry/visualization/colors";
import { Plot as Axes } from "@/registry/visualization/plot";
import { curvePath } from "@/registry/visualization/scale";

type Scale = [number, number, number[]];
type PlotProps = {
	horizontal: Scale;
	vertical: Scale;
	title: string;
	label: string;
	curves: [fn: (v: number) => number, color: string, dash?: string][];
	dots: [x: number, y: number, color: string, guide?: boolean][];
	gap?: [x: number, from: number, to: number, color: string];
	move?: (v: number) => void;
};

export function Plot({
	horizontal: [xmin, xmax, xt],
	vertical: [ymin, ymax, yt],
	title,
	label,
	curves,
	dots,
	gap,
	move,
}: PlotProps) {
	return (
		<Axes
			x={{ domain: [xmin, xmax], ticks: xt, title }}
			y={{ domain: [ymin, ymax], ticks: yt }}
			label={label}
			pick={move && ((point) => move(point.x))}
		>
			{({ x, y, top, bottom }) => (
				<>
					{curves.map(([fn, color, dash]) => (
						<path
							key={color}
							d={curvePath(xmin, xmax, x, (v) => y(fn(v)), top - 1, bottom + 1)}
							stroke={color}
							strokeWidth={2.6}
							fill="none"
							strokeDasharray={dash}
						/>
					))}
					{gap && (
						<line
							x1={x(gap[0])}
							x2={x(gap[0])}
							y1={y(gap[1])}
							y2={y(gap[2])}
							stroke={gap[3]}
							strokeWidth={2.5}
						/>
					)}
					{dots.map(([a, b, color, guide]) => (
						<g key={`${color}-${guide}`}>
							{guide && (
								<path
									d={`M${x(a)} ${y(b)}V${bottom}`}
									stroke={color}
									strokeDasharray="3 3"
								/>
							)}
							<circle
								cx={x(a)}
								cy={y(b)}
								r={guide ? 5.5 : 4}
								fill={color}
								stroke={paper}
								strokeWidth={1.5}
							/>
						</g>
					))}
				</>
			)}
		</Axes>
	);
}
