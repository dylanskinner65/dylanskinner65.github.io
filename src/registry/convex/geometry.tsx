import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { intersection } from "@/registry/convex/model";
import { action, fmt } from "@/registry/convex/parts";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import {
	green,
	ink,
	paper,
	pencil,
	primary,
	rose,
	rule,
} from "@/registry/visualization/colors";
import { Options, Readouts, Slider } from "@/registry/visualization/controls";
import { Label } from "@/registry/visualization/drawing";
import { Legend } from "@/registry/visualization/legend";
import { math } from "@/registry/visualization/math-text";
import { Plot } from "@/registry/visualization/plot";
import { MathLabel as M } from "@/registry/visualization/plot-label";
import { Equation, Workings } from "@/registry/visualization/workings";

function AxisPlot({
	stage = 2,
	value,
	change,
}: {
	stage?: number;
	value?: number;
	change?: (v: number) => void;
}) {
	const opt = value != null,
		d = -(value ?? 0),
		{ x: fx, y: fy, valid } = intersection(-d);
	const a = opt ? 2.8 : 3.18,
		b = opt ? 2.28 : 1.89;
	const label = opt
		? `Objective ${value}${valid ? ` at (${fmt(fx, 3)}, ${fmt(fy, 3)})` : " misses the feasible segment"}`
		: [
				"Both coordinates are nonnegative.",
				"Feasible triangle with vertices (0,0), (3,0), and (0,1.5).",
				"The feasible segment joins (1,1) and (1.5,0).",
			][stage];
	return (
		<Plot
			label={label}
			max={600}
			height={(w) =>
				Math.round(Math.min(323, Math.max(238, w * (opt ? 0.72 : 0.59))))
			}
			margin={{ left: 32, right: 35, top: 12, bottom: 32 }}
			x={{
				domain: [0, a],
				ticks: opt ? [0, 0.5, 1, 1.5, 2, 2.5] : [0, 0.5, 1, 1.5, 2, 2.5, 3],
			}}
			y={{ domain: [0, b], ticks: opt ? [0.5, 1, 1.5, 2] : [0.5, 1, 1.5] }}
			pick={
				opt
					? (p) =>
							change?.(
								Math.min(
									-4.8,
									Math.max(
										-11.1,
										-Math.round((4 * p.x + 5 * p.y) / 0.03) * 0.03,
									),
								),
							)
					: undefined
			}
		>
			{({ x, y, left, right, top, bottom, width }) => {
				const sm = width < 450,
					S = sm ? 13 : 16;
				const path = (points: number[][]) =>
					points
						.map(([u, v], j) => `${(j ? "L" : "M") + x(u)} ${y(v)}`)
						.join(" ");
				const line = (
					a: number[],
					b: number[],
					c: string,
					w = 2,
					dash = "",
				) => (
					<path
						d={path([a, b])}
						stroke={c}
						strokeWidth={w}
						strokeDasharray={dash}
						fill="none"
						strokeLinecap="round"
					/>
				);
				const pin = (u: number, v: number, c: string, r = 4.7) => (
					<circle
						cx={x(u)}
						cy={y(v)}
						r={r}
						fill={c}
						stroke={paper}
						strokeWidth={1.6}
					/>
				);
				const point = (
					u: number,
					v: number,
					text: string,
					dx: number,
					dy: number,
				) => (
					<M
						x={x(u) + dx}
						y={y(v) + dy}
						anchor="start"
						size={S}
						color={ink}
						halo
					>
						{text}
					</M>
				);
				return (
					<>
						<path
							d={`M${left} ${top}V${bottom}H${right}`}
							fill="none"
							stroke={pencil}
						/>
						<M x={left - 17} y={top + 2} size={S + 1} color={ink}>
							x_2
						</M>
						<M x={right + 16} y={bottom} size={S + 1} color={ink}>
							x_1
						</M>
						{stage === 0 ? (
							<>
								<rect
									x={left}
									y={top}
									width={right - left}
									height={bottom - top}
									fill={green}
									opacity=".12"
								/>
								<M x={x(1.55)} y={y(1)} color={green} size={S + 3}>
									{"x_1,x_2\\ge 0"}
								</M>
							</>
						) : (
							<>
								{!opt && (
									<path
										d={`${path([
											[0, 0],
											[3, 0],
											[0, 1.5],
										])}Z`}
										fill={green}
										opacity={stage === 1 ? 0.145 : 0.047}
									/>
								)}
								{line(
									[0, 1.5],
									[Math.min(3, a), 1.5 - Math.min(3, a) / 2],
									stage === 1 ? green : pencil,
									stage === 1 ? 2.5 : 1.4,
									stage === 1 ? "" : "5 5",
								)}
								{!opt && stage === 1 && (
									<>
										{pin(0, 1.5, green)}
										{pin(3, 0, green)}
										{pin(0, 0, green)}
										<Label x={x(0.84)} y={y(0.51)} size={S} color={green}>
											Feasible
										</Label>
										<M x={x(2.06)} y={y(1.27)} size={S} color={green} halo>
											{"x_1+2x_2=3"}
										</M>
										<path
											d={path([
												[2.06, 1.14],
												[2.06, 0.47],
											])}
											stroke={green}
											strokeDasharray="2 3"
											fill="none"
										/>
										<circle cx={x(2.06)} cy={y(0.47)} r={3} fill={green} />
									</>
								)}
								{stage === 2 && (
									<>
										{line(
											[(3 - b) / 2, b],
											[1.5, 0],
											opt ? pencil : primary,
											1.6,
											"5 5",
										)}
										{line([1, 1], [1.5, 0], green, 6)}
										{pin(1, 1, green, 6)}
										{pin(1.5, 0, green, 6)}
										{!opt && (
											<>
												{point(1, 1, "(1,1)", 12, -21)}
												{point(1.5, 0, "(1.5,0)", 9, -18)}
												<M
													x={x(2.34)}
													y={y(1.55)}
													color={primary}
													size={S}
													halo
												>
													{"2x_1+x_2=3"}
												</M>
												<path
													d={path([
														[1.65, 1.55],
														[0.725, 1.55],
													])}
													fill="none"
													stroke={primary}
													strokeDasharray="2 3"
												/>
											</>
										)}
									</>
								)}
							</>
						)}
						{opt && (
							<>
								{line([0, d / 5], [d / 4, 0], primary, 2.5)}
								<M
									x={x(d * 0.055)}
									y={y(d * 0.156) + 25}
									size={S}
									color={primary}
									halo
								>
									{String(value.toFixed(2))}
								</M>
								{valid && (
									<>
										<circle
											cx={x(fx)}
											cy={y(fy)}
											r={13}
											fill={primary}
											fillOpacity=".16"
										/>
										{pin(fx, fy, primary, 7)}
										<M
											x={Math.min(x(fx) + 12, right - 74)}
											y={y(fy) - 25}
											anchor="start"
											size={S}
											halo
											color={ink}
										>{`(${fmt(fx, 3)},${fmt(fy, 3)})`}</M>
									</>
								)}
							</>
						)}
					</>
				);
			}}
		</Plot>
	);
}
export function Region() {
	const [s, set] = useState(1);
	return (
		<FigureFrame
			title="Which points are allowed?"
			number={2}
			resetLabel="Reset constraints"
			reset={() => set(1)}
			caption={
				[
					"Both variables are nonnegative. At this point we can keep going up and to the right.",
					"Any point in the shaded triangle works, including the edges. What do you think will be left when we add the equality?",
					"We went from an entire triangle to a line segment. Every point on the thick green line satisfies all three constraints.",
				][s]
			}
			details={
				<Workings>
					<p>Use the equality to write one variable in terms of the other.</p>
					<Equation>{"x_2=3-2x_1"}</Equation>
					<p>Now substitute it into the inequality.</p>
					<Equation>{"x_1+2(3-2x_1)\\le 3"}</Equation>
					<Equation>
						{"x_1\\ge 1,\\qquad x_2\\ge 0\\implies x_1\\le 1.5"}
					</Equation>
				</Workings>
			}
		>
			<Options
				label="Build the feasible region"
				names={["Nonnegative", "Inequality", "Equality"]}
				active={s}
				select={set}
			/>
			<div className="eq">
				<Tex>{["x_1,x_2\\ge 0", "x_1+2x_2\\le 3", "2x_1+x_2=3"][s]}</Tex>
			</div>
			<AxisPlot stage={s} />
			<div className="lineup">
				<Button
					className="h-11"
					size="sm"
					variant="muted"
					disabled={s === 0}
					onClick={() => set(s - 1)}
				>
					<ChevronLeft />
					Back
				</Button>
				<div className="progress">
					{[0, 1, 2].map((j) => (
						<i key={j} style={{ background: j <= s ? primary : rule }} />
					))}
				</div>
				{action(
					<>
						{["Add inequality", "Add equality", "Start over"][s]}
						{s !== 2 && <ChevronRight />}
					</>,
					() => set((s + 1) % 3),
				)}
			</div>
		</FigureFrame>
	);
}
export function Objective() {
	const [v, set] = useState(-7.5),
		d = -v,
		{ x, y, valid: ok } = intersection(v);
	const note =
		d === 9
			? "There it is! The last point the line touches is $(1,1)$. Try lowering the objective just a little more."
			: d > 9
				? "We’ve gone too far. This would be a better value, but there isn’t a single point on the green segment that gives it."
				: d < 6
					? "The line misses on this side, too. Move the line up until it meets the bottom end of the segment."
					: "The blue dot is a feasible solution. Drag the blue line up and to the right. How low can you get the objective before the dot disappears?";
	return (
		<FigureFrame
			number={3}
			title="How low can we go?"
			resetLabel="Reset objective"
			reset={() => set(-7.5)}
			caption={note}
			details={
				<Workings>
					<p>
						Along the segment we already know how the variables are related.
					</p>
					<Equation>{"-4x_1-5(3-2x_1)=6x_1-15"}</Equation>
					<p>
						We want the smallest possible <Tex>x_1</Tex>, which we just found
						was <Tex>1</Tex>.
					</p>
					<Equation>{"6(1)-15=-9"}</Equation>
				</Workings>
			}
		>
			<Legend
				items={[
					[green, "Feasible segment"],
					[primary, "$-4x_1-5x_2$"],
					[pencil, "Constraints", "dash"],
				]}
				renderLabel={math}
			/>
			<AxisPlot value={v} change={(n) => set(+n.toFixed(2))} />
			<Readouts
				items={[
					["$x_1$", ok ? fmt(x, 3) : "\\text{—}", ink],
					["$x_2$", ok ? fmt(y, 3) : "\\text{—}", ink],
					["Feasible?", ok ? "\\text{Yes}" : "\\text{No}", ok ? green : rose],
				]}
			/>
			<div className="rule">
				<Slider
					label="Objective"
					min={-11.1}
					max={-4.8}
					step={0.03}
					value={v}
					onChange={(n) => set(+n.toFixed(2))}
				/>
			</div>
			<div className="actions">
				{action("Show minimum", () => set(-9), d === 9)}
				<Button
					size="sm"
					variant="flat-outline"
					className="h-11"
					onClick={() => set(-9.12)}
				>
					Go past it
				</Button>
			</div>
		</FigureFrame>
	);
}
