import { type ComponentProps, type ReactNode, useContext } from "react";
import { createPortal } from "react-dom";
import { Tex } from "@/registry/tex";
import { paper, pencil } from "@/registry/visualization/colors";
import { Overlay } from "@/registry/visualization/drawing";
import { MathText } from "@/registry/visualization/math-text";
import type { Size } from "@/registry/visualization/scale";

const shift = { start: "0%", middle: "-50%", end: "-100%" };

/**
 * KaTeX at a point in a drawing. It is HTML placed by percentage over the SVG,
 * inside the same positioned box, because WebKit scales a foreignObject
 * separately from its SVG when the page is zoomed.
 *
 * With words in it, put the maths between dollar signs: "Gini $0.444$".
 */
export function PlotLabel({
	frame,
	x,
	y,
	size = 14,
	color = pencil,
	anchor = "middle",
	weight = 500,
	opacity,
	halo,
	children,
}: {
	frame: Size;
	x: number;
	y: number;
	size?: number;
	color?: string;
	anchor?: keyof typeof shift;
	/** Of the words. Maths is bold with \mathbf. */
	weight?: number;
	opacity?: number;
	/** An outline in the page colour, for a label on top of a drawing. */
	halo?: boolean;
	children: string | number;
}) {
	return (
		<span
			aria-hidden="true"
			className="plot-label pointer-events-none absolute w-max select-none whitespace-nowrap leading-none"
			style={{
				left: `${(100 * x) / frame.width}%`,
				top: `${(100 * y) / frame.height}%`,
				transform: `translate(${shift[anchor]}, -50%)`,
				fontSize: size,
				fontWeight: weight,
				color,
				opacity,
				paintOrder: "stroke",
				WebkitTextStroke: halo ? `3px ${paper}` : undefined,
			}}
		>
			{typeof children === "string" && children.includes("$") ? (
				<MathText>{children}</MathText>
			) : (
				<Tex>{children}</Tex>
			)}
		</span>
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

/**
 * A note pinned to a point. It slides sideways as the point nears an edge, so
 * it stays inside the plot whatever its width. The same facts must be in the
 * drawing's label or the inspector's text, because this is hidden from them.
 */
export function PlotTooltip({
	frame,
	x,
	y,
	bottom = y,
	children,
}: {
	frame: Size;
	x: number;
	y: number;
	/** The lower edge of a tall mark, when `y` is its upper edge. */
	bottom?: number;
	children: ReactNode;
}) {
	const along = (100 * x) / frame.width;
	const above = y > frame.height * 0.3;
	return (
		<div
			aria-hidden="true"
			data-plot-tooltip
			className="plot-label pointer-events-none absolute z-10 w-max max-w-full select-none rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground"
			style={{
				left: `${along}%`,
				top: `${(100 * (above ? y : bottom)) / frame.height}%`,
				transform: `translate(${-along}%, ${above ? "calc(-100% - 0.75rem)" : "0.75rem"})`,
			}}
		>
			{children}
		</div>
	);
}
