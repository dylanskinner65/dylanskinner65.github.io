import { paper } from "@/registry/visualization/colors";

type Place = number | string;

/**
 * An estimate with its interval, along either axis. `at` is the pixel position
 * across it. The other three can be percentages, for an unmeasured <svg>.
 */
export function Interval({
	axis,
	at,
	low,
	high,
	value,
	color,
	mark = "dot",
	radius = 4.5,
}: {
	axis: "x" | "y";
	at: number;
	low: Place;
	high: Place;
	value: Place;
	color: string;
	mark?: "dot" | "ring" | "square";
	radius?: number;
}) {
	const along = (from: Place, to: Place) =>
		axis === "x"
			? { x1: from, x2: to, y1: at, y2: at }
			: { x1: at, x2: at, y1: from, y2: to };
	const across = (place: Place) =>
		axis === "x"
			? { x1: place, x2: place, y1: at - 4, y2: at + 4 }
			: { x1: at - 4, x2: at + 4, y1: place, y2: place };
	const [x, y] = axis === "x" ? [value, at] : [at, value];
	return (
		<g stroke={color} strokeWidth={1.5}>
			<line {...along(low, high)} />
			<line {...across(low)} />
			<line {...across(high)} />
			{mark === "square" ? (
				<rect
					x={x}
					y={y}
					width={2 * radius}
					height={2 * radius}
					transform={`translate(${-radius} ${-radius})`}
					fill={color}
					strokeWidth={2}
				/>
			) : (
				<circle
					cx={x}
					cy={y}
					r={radius}
					fill={mark === "ring" ? paper : color}
					strokeWidth={2}
				/>
			)}
		</g>
	);
}
