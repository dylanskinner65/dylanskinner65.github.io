import type { ReactNode } from "react";
import { paper, primary } from "@/registry/visualization/colors";

/**
 * A formula on the left, and what it comes to on the right. KaTeX puts a tall
 * unseen box around a superscript, which would take presses meant for the
 * control above, so the row lets them through.
 */
export function Row({ children }: { children: ReactNode }) {
	return (
		<div className="pointer-events-none flex min-h-9 flex-wrap items-center justify-between gap-x-2 text-base">
			{children}
		</div>
	);
}

export function Verdict({ children }: { children: string }) {
	return (
		<strong className="text-sm font-medium text-muted-foreground">
			{children}
		</strong>
	);
}

/** Sliders between hairlines, with their tracks lined up. */
export function Controls({ children }: { children: ReactNode }) {
	return (
		<div className="mt-2 divide-y border-y [&_label]:min-w-14 [&_label]:shrink-0">
			{children}
		</div>
	);
}

/** One or two buttons under the controls. */
export function Actions({ children }: { children: ReactNode }) {
	return (
		<div className="mt-2.5 flex min-h-11 items-center justify-between gap-1">
			{children}
		</div>
	);
}

/** The point the reader is moving, ringed so it stays clear of the curves. */
export function Dot({
	x,
	y,
	r = 6,
	color = primary,
}: {
	x: number;
	y: number;
	r?: number;
	color?: string;
}) {
	return (
		<circle
			cx={x}
			cy={y}
			r={r + 1.5}
			fill={color}
			stroke={paper}
			strokeWidth={3}
		/>
	);
}
