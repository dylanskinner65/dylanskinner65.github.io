import { useLayoutEffect, useMemo, useRef } from "react";
import {
	height as heightAt,
	projection,
	type Shape,
} from "@/registry/optimization/model";
import { blue, ink, orange, paper } from "@/registry/visualization/colors";
import { Canvas, Drawing } from "@/registry/visualization/drawing";
import { Legend } from "@/registry/visualization/legend";
import { math } from "@/registry/visualization/math-text";
import {
	type Rotation,
	RotationControls,
	RotationHandle,
} from "@/registry/visualization/rotation";
import { linePath } from "@/registry/visualization/scale";

/** Where both surfaces start. Each figure keeps its own rotation from there. */
export const view = { initialAngle: 32, initialTilt: 29 };

type Props = {
	shape: Shape;
	/** How tall one unit of the function is drawn. */
	lift: number;
	rotation: Rotation;
	label: string;
};

export function Surface(props: Props) {
	return (
		<>
			<Canvas max={610}>
				{(width) => <Terrain {...props} width={width} />}
			</Canvas>
			<Legend
				items={[
					[blue, "Along $x$"],
					[orange, "Along $y$", "dash"],
					[ink, "Origin", "dot"],
				]}
				renderLabel={math}
			/>
			<RotationControls rotation={props.rotation} />
		</>
	);
}

/** The mesh on a canvas, with the two axes and the origin drawn over it. */
function Terrain({
	shape,
	lift,
	rotation,
	label,
	width,
}: Props & { width: number }) {
	const { angle, tilt } = rotation;
	const tall = width < 360 ? 224 : width < 500 ? 253 : 305;
	const ref = useRef<HTMLCanvasElement>(null);
	const scene = useMemo(
		() => projection(width, tall, shape, lift, angle, tilt),
		[width, tall, shape, lift, angle, tilt],
	);
	useLayoutEffect(() => {
		const el = ref.current,
			ctx = el?.getContext("2d");
		if (!el || !ctx) return;
		const paint = () => {
			const ratio = Math.min(devicePixelRatio, 2);
			el.width = Math.round(width * ratio);
			el.height = Math.round(tall * ratio);
			ctx.scale(ratio, ratio);
			// The canvas wears both inks, so the theme has already resolved them.
			const { color, borderColor } = getComputedStyle(el);
			mesh(ctx, scene, shape, lift, width < 400 ? 18 : 24, color, borderColor);
		};
		paint();
		// ThemeProvider changes the root after layout, so paint again then.
		const observer = new MutationObserver(paint);
		observer.observe(document.documentElement, {
			attributeFilter: ["data-theme"],
		});
		return () => observer.disconnect();
	}, [scene, shape, lift, width, tall]);

	const steps = Array.from({ length: 81 }, (_, i) => i / 40 - 1);
	const origin = scene.project(0, 0);
	return (
		<div className="relative" style={{ height: tall }}>
			<canvas
				ref={ref}
				className="block size-full select-none"
				style={{ color: blue, borderColor: paper }}
			/>
			<div className="pointer-events-none absolute inset-0">
				<Drawing width={width} height={tall} label={label}>
					{[
						{ color: blue, dash: undefined, at: (v: number) => [v, 0] },
						{ color: orange, dash: "7 3", at: (v: number) => [0, v] },
					].map(({ color, dash, at }) => {
						const path = linePath(
							steps.map((v) => scene.project(at(v)[0], at(v)[1])),
						);
						return (
							<g key={color} fill="none">
								<path d={path} stroke={paper} strokeWidth={4.8} />
								<path
									d={path}
									stroke={color}
									strokeWidth={2.8}
									strokeDasharray={dash}
								/>
							</g>
						);
					})}
					<circle
						cx={origin.x}
						cy={origin.y}
						r={7}
						fill={ink}
						stroke={paper}
						strokeWidth={3}
					/>
				</Drawing>
			</div>
			<RotationHandle rotation={rotation} name="Rotate surface" />
		</div>
	);
}

/** Paints the square from -1 to 1, back to front, so near faces hide far ones. */
function mesh(
	ctx: CanvasRenderingContext2D,
	{ project, depth }: ReturnType<typeof projection>,
	shape: Shape,
	lift: number,
	count: number,
	pen: string,
	ground: string,
) {
	const size = 2 / count;
	const at = (i: number) => i * size - 1;
	const corners = Array.from({ length: count + 1 }, (_, i) =>
		Array.from({ length: count + 1 }, (_, j) => project(at(i), at(j))),
	);
	const faces = Array.from({ length: count * count }, (_, k) => {
		const i = Math.floor(k / count),
			j = k % count,
			x = at(i + 0.5),
			y = at(j + 0.5);
		// Lit from one side: brighter where the surface climbs along x and y.
		const climb =
			heightAt(shape, x + 0.01, y + 0.005) -
			heightAt(shape, x - 0.01, y - 0.005);
		return {
			i,
			j,
			depth: depth(x, y),
			light: 0.5 + 0.5 * Math.tanh(50 * lift * climb),
		};
	}).sort((a, b) => a.depth - b.depth);
	const trace = (points: { x: number; y: number }[]) => {
		ctx.beginPath();
		for (const { x, y } of points) ctx.lineTo(x, y);
	};
	ctx.lineJoin = "round";
	for (const { i, j, depth: near, light } of faces) {
		trace([
			corners[i][j],
			corners[i + 1][j],
			corners[i + 1][j + 1],
			corners[i][j + 1],
		]);
		ctx.closePath();
		ctx.globalAlpha = 1;
		ctx.fillStyle = ctx.strokeStyle = ground;
		ctx.lineWidth = 1;
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = ctx.strokeStyle = pen;
		ctx.globalAlpha = 0.13 + 0.27 * light + 0.055 * near;
		ctx.fill();
		ctx.globalAlpha = 0.32;
		ctx.lineWidth = 0.66;
		ctx.stroke();
	}
	const edge = Array.from({ length: 65 }, (_, i) => i / 32 - 1);
	ctx.globalAlpha = 0.85;
	ctx.lineWidth = 1.15;
	for (const side of [-1, 1]) {
		trace(edge.map((v) => project(v, side)));
		ctx.stroke();
		trace(edge.map((v) => project(side, v)));
		ctx.stroke();
	}
}
