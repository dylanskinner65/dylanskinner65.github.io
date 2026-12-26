import {
	type ComponentProps,
	createContext,
	type ReactNode,
	useContext,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { ink, paper } from "@/registry/visualization/colors";
import { PlotLabel } from "@/registry/visualization/plot-label";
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

/** The HTML over a drawing, where MathLabel puts its text. */
const Overlay = createContext<{ size: Size; layer: HTMLElement | null }>({
	size: { width: 0, height: 0 },
	layer: null,
});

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
	const [layer, setLayer] = useState<HTMLElement | null>(null);
	return (
		<Overlay value={{ size: { width, height }, layer }}>
			<svg
				role="img"
				aria-label={label}
				viewBox={`0 0 ${width} ${height}`}
				className="block w-full overflow-visible"
				style={{ height }}
			>
				{children}
			</svg>
			<div ref={setLayer} className="pointer-events-none absolute inset-0" />
		</Overlay>
	);
}

/**
 * A PlotLabel from inside a Drawing, for a mark that carries its own number.
 * It is HTML over the SVG, so it covers every shape in the drawing.
 */
export function MathLabel(
	props: Omit<ComponentProps<typeof PlotLabel>, "frame">,
) {
	const { size, layer } = useContext(Overlay);
	return layer && createPortal(<PlotLabel frame={size} {...props} />, layer);
}

/** Words inside a drawing. Maths and numbers use PlotLabel or MathLabel. */
export function Label({
	x,
	y,
	size = 13,
	anchor = "middle",
	color = ink,
	weight = 500,
	mono,
	halo,
	children,
}: {
	x: number;
	y: number;
	size?: number;
	anchor?: "start" | "middle" | "end";
	color?: string;
	weight?: number;
	mono?: boolean;
	/** An outline in the page colour, for words on top of a drawing. */
	halo?: boolean;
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
			{...(halo && {
				stroke: paper,
				strokeWidth: 4,
				strokeLinejoin: "round",
				paintOrder: "stroke",
			})}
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
