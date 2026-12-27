import { useLayoutEffect, useRef, useState } from "react";
import { Tex } from "@/registry/tex";
import { paper } from "@/registry/visualization/colors";
import { Clip } from "@/registry/visualization/drawing";
import { fmt } from "@/registry/visualization/format";
import type { Frame } from "@/registry/visualization/scale";
import { clamp, curvePath } from "@/registry/visualization/scale";
export const fixed = (x: number, n = 2) => fmt(x, n),
	ticks = [0, 0.2, 0.4, 0.6, 0.8, 1],
	theta = "\\theta",
	hat = "\\hat{\\theta}",
	snap = (x: number) => clamp(Math.round(x * 100) / 100, 0, 1);
export const mark = (x: number, y: number, c: string, r = 5.5) => (
	<circle cx={x} cy={y} r={r} fill={c} stroke={paper} strokeWidth={2} />
);
export const line = (x: number, y: number, b: number, c: string) => (
	<path
		d={`M${x} ${y}V${b}`}
		stroke={c}
		strokeWidth={1.6}
		strokeDasharray="5 4"
	/>
);
export const Axis = () => (
	<div className="text-center text-muted-foreground text-xs mb-2">
		Probability of heads <Tex>{theta}</Tex>
	</div>
);
export function Curve({
	frame,
	fn,
	c,
	shade = true,
}: {
	frame: Frame;
	fn: (t: number) => number;
	c: string;
	shade?: boolean;
}) {
	const { x, y, top, bottom, left, right } = frame;
	// Log-likelihood tends to -infinity. Clip the path where it leaves
	// the plot instead of clamping its tails to a flat minimum.
	const d = shade
		? curvePath(0, 1, x, (v) => y(fn(v)), top - 0.1, bottom + 0.1)
		: curvePath(0.00001, 0.99999, x, (v) => y(fn(v)), top, Infinity);
	const stroke = (
		<path
			d={d}
			fill="none"
			stroke={c}
			strokeWidth={2.7}
			strokeLinecap="round"
		/>
	);
	if (!shade) return <Clip frame={frame}>{stroke}</Clip>;
	return (
		<>
			<path d={`${d}L${right} ${bottom}H${left}Z`} fill={c} opacity={0.085} />
			{stroke}
		</>
	);
}
export function useTween(target: number, ms: number) {
	const v = useRef(target),
		[val, show] = useState(target);
	useLayoutEffect(() => {
		const from = v.current;
		if (target === from) return;
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
			v.current = target;
			show(target);
			return;
		}
		const start = performance.now();
		let raf: number;
		function tick(t: number) {
			const u = clamp((t - start) / ms, 0, 1);
			v.current =
				u === 1 ? target : from + (target - from) * u * u * (3 - 2 * u);
			show(v.current);
			if (u < 1) raf = requestAnimationFrame(tick);
		}
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [target, ms]);
	return val;
}
