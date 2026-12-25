import { type PointerEvent, useRef } from "react";
import { Canvas, Drawing, Label, pencil, rule } from "@/registry/tree/drawing";
import { PlotLabel } from "@/registry/xgboost/math";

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

export function curvePath(
	start: number,
	end: number,
	x: (v: number) => number,
	y: (v: number) => number,
	top: number,
	bottom: number,
) {
	let path = "",
		move = true;
	for (let i = 0; i <= 240; i++) {
		const v = start + ((end - start) * i) / 240,
			py = y(v);
		if (py < top || py > bottom) {
			move = true;
			continue;
		}
		path += `${move ? "M" : "L"}${x(v).toFixed(2)} ${py.toFixed(2)}`;
		move = false;
	}
	return path;
}

export function Plot(props: PlotProps) {
	return <Canvas>{(width) => <Graph width={width} {...props} />}</Canvas>;
}

function Graph({
	width,
	horizontal: [xmin, xmax, xt],
	vertical: [ymin, ymax, yt],
	title,
	label,
	curves,
	dots,
	gap,
	move,
}: PlotProps & { width: number }) {
	const height = width < 460 ? 231 : 272,
		left = 31,
		right = width - 15,
		top = 12,
		bottom = height - 39;
	const x = (v: number) => left + ((v - xmin) * (right - left)) / (xmax - xmin);
	const y = (v: number) =>
		bottom - ((v - ymin) * (bottom - top)) / (ymax - ymin);
	const start = useRef<number | null>(null);
	function pick(e: PointerEvent<HTMLDivElement>) {
		const rect = e.currentTarget.getBoundingClientRect();
		const px = ((e.clientX - rect.left) * width) / rect.width;
		move?.(xmin + ((xmax - xmin) * (px - left)) / (right - left));
	}
	return (
		<div
			className={move ? "touch-pan-y cursor-ew-resize select-none" : ""}
			onPointerDown={(e) => {
				if (move && e.isPrimary && e.button === 0) {
					e.currentTarget.setPointerCapture(e.pointerId);
					start.current = e.clientX;
					if (e.pointerType === "mouse") pick(e);
				}
			}}
			onPointerMove={(e) => {
				if (
					start.current !== null &&
					e.currentTarget.hasPointerCapture(e.pointerId) &&
					Math.abs(start.current - e.clientX) > 4
				)
					pick(e);
			}}
			onPointerUp={(e) => {
				if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e);
			}}
			onLostPointerCapture={() => {
				start.current = null;
			}}
		>
			<Drawing width={width} height={height} label={label}>
				{yt.map((v) => (
					<path
						key={v}
						d={`M${left} ${y(v)}H${right}`}
						stroke={v === 0 ? pencil : rule}
						strokeDasharray={v === 0 ? undefined : "3 4"}
					/>
				))}
				{xt.map((v) => (
					<path
						key={v}
						d={`M${x(v)} ${top}V${bottom}`}
						stroke={rule}
						strokeDasharray="3 5"
					/>
				))}
				<Label x={(left + right) / 2} y={height - 8} color={pencil}>
					{title}
				</Label>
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
							stroke="var(--background)"
							strokeWidth={1.5}
						/>
					</g>
				))}
			</Drawing>
			{xt.map((v) => (
				<PlotLabel
					key={v}
					x={x(v)}
					y={bottom + 13}
					width={width}
					height={height}
					color={pencil}
					size={width < 460 ? 12 : 14}
				>
					{v}
				</PlotLabel>
			))}
			{yt.map((v) => (
				<PlotLabel
					key={v}
					x={left - 6}
					y={y(v)}
					width={width}
					height={height}
					color={pencil}
					end
					size={width < 460 ? 12 : 14}
				>
					{v}
				</PlotLabel>
			))}
		</div>
	);
}
