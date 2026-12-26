import {
	type ReactNode,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { ink } from "@/registry/visualization/colors";
import type { Frame, Size } from "@/registry/visualization/scale";

/** Draw at the measured width, so text stays the same size on every screen. */
export function Canvas({
	max,
	children,
}: {
	max?: number;
	children: (width: number) => ReactNode;
}) {
	const ref = useRef<HTMLDivElement>(null);
	const [width, setWidth] = useState(0);
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		setWidth(el.clientWidth);
		const resize = new ResizeObserver(() => setWidth(el.clientWidth));
		resize.observe(el);
		return () => resize.disconnect();
	}, []);
	return (
		<div
			ref={ref}
			className="relative mx-auto w-full"
			style={{ maxWidth: max }}
		>
			{/* The column can measure near zero before its styles settle. */}
			{width >= 200 && children(width)}
		</div>
	);
}

/** The label is the text alternative: say what the figure shows right now. */
export function Drawing({
	width,
	height,
	label,
	children,
}: Size & {
	label: string;
	children: ReactNode;
}) {
	return (
		<svg
			role="img"
			aria-label={label}
			viewBox={`0 0 ${width} ${height}`}
			className="block w-full overflow-visible"
			style={{ height }}
		>
			{children}
		</svg>
	);
}

/** Words inside a drawing. Maths and tick values use PlotLabel. */
export function Label({
	x,
	y,
	size = 13,
	anchor = "middle",
	color = ink,
	weight = 500,
	mono,
	children,
}: {
	x: number;
	y: number;
	size?: number;
	anchor?: "start" | "middle" | "end";
	color?: string;
	weight?: number;
	mono?: boolean;
	children: ReactNode;
}) {
	return (
		<text
			x={x}
			y={y}
			fontSize={size}
			fontWeight={weight}
			fill={color}
			textAnchor={anchor}
			dominantBaseline="central"
			className={mono ? "font-mono" : undefined}
		>
			{children}
		</text>
	);
}

/** Cuts marks off at the edge of the data area. */
export function Clip({
	frame: { left, right, top, bottom },
	children,
}: {
	frame: Frame;
	children: ReactNode;
}) {
	const id = useId();
	return (
		<>
			<clipPath id={id}>
				<rect x={left} y={top} width={right - left} height={bottom - top} />
			</clipPath>
			<g clipPath={`url(#${id})`}>{children}</g>
		</>
	);
}
