import {
	clamp,
	plotFrame,
	type Size,
	type XY,
} from "@/registry/visualization/scale";

export const COUNT = 25_000;
/** The 25,000th prime. */
const LAST = 287_117;

/** Every prime up to the last one, by the sieve of Eratosthenes. */
function sieve() {
	const composite = new Uint8Array(LAST + 1);
	const found: number[] = [];
	for (let n = 2; n <= LAST; n++) {
		if (composite[n]) continue;
		found.push(n);
		for (let m = n * n; m <= LAST; m += n) composite[m] = 1;
	}
	return found;
}

/** A prime p sits at radius p and angle p radians, as in the original graph. */
export const position = (p: number): XY => ({
	x: p * Math.cos(p),
	y: p * Math.sin(p),
});

export const primes = sieve();
export const points = primes.map(position);

/** Half the shorter side of the drawing at zoom 0, which fits every prime. */
const REACH = 300_000;
/** Each unit of zoom makes the view ten times smaller. */
export const MAX_ZOOM = 4;
/** The middle of the view in data units, and how far in it is. */
export type View = XY & { zoom: number };
export const whole: View = { x: 0, y: 0, zoom: 0 };

/** Keeps the view inside the spiral, so nobody pans into empty space. */
export function limit({ x, y, zoom }: View): View {
	const z = clamp(zoom, 0, MAX_ZOOM);
	const room = REACH * (1 - 10 ** -z);
	return { x: clamp(x, -room, room), y: clamp(y, -room, room), zoom: z };
}

/** Data units per pixel. */
export const unit = ({ zoom }: View, { width, height }: Size) =>
	(2 * REACH) / 10 ** zoom / Math.min(width, height);

/** Scales for a view. Both axes share one, so the spiral stays round. */
export function viewFrame(view: View, size: Size) {
	const w = (size.width / 2) * unit(view, size),
		h = (size.height / 2) * unit(view, size);
	return plotFrame({
		...size,
		x: [view.x - w, view.x + w],
		y: [view.y - h, view.y + h],
		margin: { top: 0, right: 0, bottom: 0, left: 0 },
	});
}

/** The index of the first prime that is at least `v`. */
function first(v: number) {
	let low = 0,
		high = COUNT;
	while (low < high) {
		const mid = (low + high) >> 1;
		if (primes[mid] < v) low = mid + 1;
		else high = mid;
	}
	return low;
}

/** The indexes of the primes in view. */
export function inView(view: View, size: Size) {
	const w = (size.width / 2) * unit(view, size),
		h = (size.height / 2) * unit(view, size);
	const found: number[] = [];
	// A prime is its own distance from the center, so only a ring can be in view.
	const middle = Math.hypot(view.x, view.y),
		corner = Math.hypot(w, h);
	const end = first(middle + corner + 1);
	for (let i = first(middle - corner); i < end; i++) {
		const { x, y } = points[i];
		if (Math.abs(x - view.x) <= w && Math.abs(y - view.y) <= h) found.push(i);
	}
	return found;
}

/** The closest of `among` to a point, or null if none is within `reach`. */
export function nearest({ x, y }: XY, among: readonly number[], reach: number) {
	let best: number | null = null,
		away = reach;
	for (const i of among) {
		const d = Math.hypot(points[i].x - x, points[i].y - y);
		if (d <= away) {
			away = d;
			best = i;
		}
	}
	return best;
}

/** Between two views at `t` from 0 to 1, zooming evenly toward one fixed point. */
export function between(from: View, to: View, t: number): View {
	if (t >= 1) return to;
	const zoom = from.zoom + (to.zoom - from.zoom) * t;
	const size = (z: number) => 10 ** -z;
	const left =
		from.zoom === to.zoom
			? 1 - t
			: (size(zoom) - size(to.zoom)) / (size(from.zoom) - size(to.zoom));
	return {
		x: to.x + (from.x - to.x) * left,
		y: to.y + (from.y - to.y) * left,
		zoom,
	};
}

/** What the figure shows at each distance, or how to get back from nowhere. */
export function pattern(zoom: number, empty: boolean) {
	if (empty)
		return "None are in view here. Zoom out or use Reset to find them.";
	if (zoom < 1) return "From this far out, they line up in $280$ rays.";
	if (zoom < 3) return "At this distance, they form $20$ spirals.";
	return "Up close, you can pick out single primes. Zoom out and they join into spirals.";
}
