import { fmt } from "@/registry/visualization/format";
import { clamp, type XY } from "@/registry/visualization/scale";

const RAD = Math.PI / 180;

/** Numbers added up after "=", or after "≈" when the digits shown leave something out. */
export function about(v: number | readonly number[], digits: number) {
	const terms = [v].flat() as number[];
	const exact = terms.every(
		(n) => Math.abs(n - Number(n.toFixed(digits))) < 1e-10,
	);
	return `${exact ? "=" : "\\approx "}${terms.map((n) => fmt(n, digits)).join("+")}`;
}

/** The two valleys of Figure 1. Both terms are zero at x = -1. */
export const valleys = (x: number, equal: boolean) =>
	(x * x - 1) ** 2 + (equal ? 0 : 0.2 * (2 + 3 * x - x ** 3));

/** The unit vector at an angle. Exact on the axes, where the caption changes. */
export function direction(degrees: number): XY {
	const quarter = degrees / 90;
	if (Number.isInteger(quarter))
		return {
			x: [1, 0, -1, 0][quarter % 4],
			y: [0, 1, 0, -1][quarter % 4],
		};
	return { x: Math.cos(degrees * RAD), y: Math.sin(degrees * RAD) };
}
/** Df(p)q for x² + y² at p = (1, 0). */
export const slope = (degrees: number) => 2 * direction(degrees).x;
/** f(p + tq) = |p|² + 2t(p·q) + t²|q|². */
export const along = (t: number, degrees: number) =>
	1 + slope(degrees) * t + t * t;

/**
 * f(x, y) = (first x² + second y²)/2 + fourth y⁴. The first two numbers are the
 * eigenvalues of the Hessian at the origin, and the last can't change them.
 */
export type Shape = { first: number; second: number; fourth: number };
export const height = (
	{ first, second, fourth }: Shape,
	x: number,
	y: number,
) => (first * x * x + second * y * y) / 2 + fourth * y ** 4;

/** What the origin is. The fourth power only decides when `second` is zero. */
export function kind({ first, second, fourth }: Shape) {
	const other = second || fourth;
	if (first * other < 0) return "Saddle point";
	if (!first && !other) return "Flat plane";
	const up = first + other > 0;
	if (!first || !other) return up ? "Line of minima" : "Line of maxima";
	return up ? "Strict minimum" : "Strict maximum";
}

/** The function as KaTeX, without terms that are zero. */
export function formula({ first, second, fourth }: Shape) {
	const terms = [
		[first / 2, "x^2"],
		[second / 2, "y^2"],
		[fourth, "y^4"],
	] as const;
	const text = terms
		.filter(([weight]) => weight)
		.map(([weight, power], i) => {
			const size = Math.abs(weight);
			const sign = weight < 0 ? "-" : i ? "+" : "";
			return `${sign}${size === 1 ? "" : size}${power}`;
		})
		.join("");
	return `f(x,y)=${text || "0"}`;
}

/**
 * Where the square from -1 to 1 lands in a drawing. `lift` is how tall one unit
 * of the function is drawn. `depth` grows toward the reader.
 */
export function projection(
	width: number,
	tall: number,
	shape: Shape,
	lift: number,
	angle: number,
	tilt: number,
) {
	const cos = Math.cos(RAD * angle),
		sin = Math.sin(RAD * angle);
	const ground = Math.sin(RAD * tilt),
		up = lift * Math.cos(RAD * tilt);
	// Room for the whole turn, so the surface keeps its size as it goes around.
	let low = 0,
		high = 0;
	for (let i = 0; i <= 22; i++)
		for (let j = 0; j <= 22; j++) {
			const reach = ground * Math.hypot(i / 22, j / 22),
				z = up * height(shape, i / 22, j / 22);
			low = Math.max(low, reach - z);
			high = Math.min(high, -reach - z);
		}
	const across = (width - 22) / (2 * Math.SQRT2),
		down = Math.min((tall - 20) / Math.max(low - high, 1.65), across * 0.99);
	const depth = (x: number, y: number) => x * sin + y * cos;
	return {
		depth,
		project(x: number, y: number): XY {
			const v = ground * depth(x, y) - up * height(shape, x, y);
			return {
				x: width / 2 + across * (x * cos - y * sin),
				y: tall / 2 + down * (v - (low + high) / 2),
			};
		},
	};
}

/** The two squares in f(x, y) = (1 - x)² + 100(y - x²)². */
export const rosenbrock = (x: number, y: number) =>
	[(1 - x) ** 2, 100 * (y - x * x) ** 2] as const;

/**
 * The part of a Rosenbrock level curve between two values of x, all the way
 * around. On it, 1 - x and 10(y - x²) are the legs of a right triangle.
 */
export function contour(level: number, from: number, to: number): XY[] {
	const reach = Math.sqrt(level);
	const start = Math.acos(clamp((to - 1) / reach, -1, 1)),
		end = Math.acos(clamp((from - 1) / reach, -1, 1));
	const side = (way: 1 | -1) =>
		Array.from({ length: 121 }, (_, i) => {
			const a = start + ((end - start) * i) / 120;
			const x = 1 + reach * Math.cos(a);
			return { x, y: x * x + (way * reach * Math.sin(a)) / 10 };
		});
	return [...side(1), ...side(-1).reverse()];
}
