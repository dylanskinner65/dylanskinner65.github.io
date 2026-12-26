export type Range = readonly [from: number, to: number];
export type XY = { x: number; y: number };
export type Size = { width: number; height: number };
export type Scale = ((value: number) => number) & {
	invert: (pixel: number) => number;
};

export function linearScale([d0, d1]: Range, [r0, r1]: Range): Scale {
	return Object.assign((v: number) => r0 + ((v - d0) * (r1 - r0)) / (d1 - d0), {
		invert: (p: number) => d0 + ((p - r0) * (d1 - d0)) / (r1 - r0),
	});
}

/** Below this drawing width, figures use their phone height and 12px ticks. */
const NARROW = 460;
export const isNarrow = (width: number) => width < NARROW;

export type Margin = {
	top: number;
	right: number;
	bottom: number;
	left: number;
};
/** Room for a tick row, an axis title and two-digit y ticks. */
const margins: Margin = { top: 12, right: 15, bottom: 39, left: 31 };

/** A plot's size, the pixel edges of its data area, and the scales inside it. */
export type Frame = Size & Margin & { x: Scale; y: Scale };

export function plotFrame({
	width,
	height,
	x,
	y,
	margin,
}: Size & { x: Range; y: Range; margin?: Partial<Margin> }): Frame {
	const m = { ...margins, ...margin };
	const left = m.left,
		right = width - m.right,
		top = m.top,
		bottom = height - m.bottom;
	return {
		width,
		height,
		left,
		right,
		top,
		bottom,
		x: linearScale(x, [left, right]),
		y: linearScale(y, [bottom, top]),
	};
}

export const clamp = (v: number, min: number, max: number) =>
	Math.max(min, Math.min(max, v));

/** The nearest value a slider with these settings could hold. */
export function snap(
	v: number,
	{ min, max, step }: { min: number; max: number; step: number },
) {
	const round = (n: number) => Number(n.toFixed(10));
	const last = Math.floor(round((max - min) / step));
	const steps = Math.min(last, Math.round((clamp(v, min, max) - min) / step));
	// Rounding drops the tail that repeated decimal steps leave behind.
	return round(min + steps * step);
}

export const linePath = (points: readonly XY[]) =>
	points
		.map(({ x, y }, i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`)
		.join("");

/** Samples a function, lifting the pen wherever it leaves the plot. */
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
