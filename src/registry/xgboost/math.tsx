import { type ReactNode, useId } from "react";
import { Tex } from "@/registry/tex";
export const fmt = (v: number, digits = 3) =>
	v.toFixed(digits).replace(/^-0\.0+$/, (s) => s.slice(1));
export const signed = (v: number, digits = 3) =>
	(v > 0 ? "+" : "") + fmt(v, digits);

// Keep KaTeX in the same coordinate system as the SVG. WebKit can scale
// foreignObject independently from its parent when zooming.
export function PlotLabel({
	x,
	y,
	width,
	height,
	size = 14,
	color,
	end,
	children,
}: {
	x: number;
	y: number;
	width: number;
	height: number;
	size?: number;
	color: string;
	end?: boolean;
	children: string | number;
}) {
	return (
		<span
			aria-hidden="true"
			className="pointer-events-none absolute w-max -translate-y-1/2 select-none whitespace-nowrap leading-none xgb-label"
			style={{
				left: `${(100 * x) / width}%`,
				top: `${(100 * y) / height}%`,
				transform: end ? "translateX(-100%)" : "translateX(-50%)",
				fontSize: size,
				color,
			}}
		>
			<Tex>{children}</Tex>
		</span>
	);
}

export function Slider({
	label,
	name,
	value,
	min = 0,
	max,
	step,
	onChange,
}: {
	label: ReactNode;
	name: string;
	value: number;
	min?: number;
	max: number;
	step: number;
	onChange: (v: number) => void;
}) {
	const id = useId();
	return (
		<div className="flex items-center gap-2 text-xs @xs:text-sm">
			<label htmlFor={id}>{label}</label>
			<input
				id={id}
				aria-label={name}
				type="range"
				min={min}
				max={max}
				step={step}
				value={value}
				onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
				className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
			/>
			<output htmlFor={id} className="w-12 text-right text-primary">
				<Tex>{fmt(value, 2)}</Tex>
			</output>
		</div>
	);
}
