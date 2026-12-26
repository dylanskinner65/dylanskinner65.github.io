import { useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import {
	center,
	constrained,
	contour,
	excess,
	type Method,
	size,
} from "@/registry/linear/model";
import { Lead } from "@/registry/linear/scatter";
import { Tex } from "@/registry/tex";
import {
	blue,
	green,
	ink,
	paper,
	pencil,
	purple,
} from "@/registry/visualization/colors";
import { Options, Readouts, Slider } from "@/registry/visualization/controls";
import { Clip } from "@/registry/visualization/drawing";
import { fmt } from "@/registry/visualization/format";
import { Legend } from "@/registry/visualization/legend";
import { Plot } from "@/registry/visualization/plot";
import { PlotLabel } from "@/registry/visualization/plot-label";
import { linePath, snap } from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";

const methods: Method[] = ["Ridge", "Lasso"];
const inks = { Ridge: green, Lasso: purple };
const radius = { min: 0.25, max: 3.5, step: 0.05 };
const across = [-3.8, 4.6] as const,
	up = [-3.7, 4.1] as const;
const edge = 4;
const weight = (name: string, lambda: number) =>
	`\\lambda_{\\text{${name}}}${lambda === 0 ? "=0" : `\\approx${fmt(lambda, 2)}`}`;
const turns = Array.from({ length: 181 }, (_, i) => (i * Math.PI) / 90);
/** Square roots of the loss above its minimum. */
const levels = [0.4, 0.82, 1.28, 1.86, 2.5, 3.25, 4.05, 4.9, 5.8];
const trail = Object.fromEntries(
	methods.map((method) => [
		method,
		Array.from({ length: 129 }, (_, i) =>
			constrained(method, 0.001 + i / 40),
		).map(({ beta: [x, y] }) => ({ x, y })),
	]),
);

function Region({
	method,
	t,
	move,
}: {
	method: Method;
	t: number;
	move: (t: number) => void;
}) {
	const { beta } = constrained(method, t);
	const touching = Math.sqrt(excess(beta));
	const color = inks[method];
	const shape = method === "Ridge" ? "circle" : "diamond";
	return (
		<Plot
			x={{ domain: across, ticks: [] }}
			y={{ domain: up, ticks: [] }}
			max={400}
			margin={{ left: edge, right: edge, top: edge, bottom: edge }}
			// One unit is as long across as it is up, so the circle is round.
			height={(width) =>
				((width - 2 * edge) * (up[1] - up[0])) / (across[1] - across[0]) +
				2 * edge
			}
			label={`${method}. A ${shape} of radius ${fmt(t, 2)} around zero. The smallest loss inside it is at ${fmt(beta[0], 2)}, ${fmt(beta[1], 2)}. Least squares is at ${center.join(", ")}.`}
			pick={(p) => move(snap(size(method, [p.x, p.y]), radius))}
			overlay={(frame) => (
				<>
					<PlotLabel
						frame={frame}
						x={frame.right - 12}
						y={frame.y(0) + 15}
						color={ink}
					>
						{"\\beta_1"}
					</PlotLabel>
					<PlotLabel
						frame={frame}
						x={frame.x(0) + 15}
						y={frame.top + 12}
						color={ink}
					>
						{"\\beta_2"}
					</PlotLabel>
				</>
			)}
		>
			{(frame) => {
				const { x, y } = frame;
				const at = (p: readonly number[]) => ({ x: x(p[0]), y: y(p[1]) });
				const oval = (root: number) =>
					`${linePath(turns.map((turn) => at(contour(root ** 2, turn))))}Z`;
				const region =
					method === "Ridge"
						? turns.map((turn) => [t * Math.cos(turn), t * Math.sin(turn)])
						: [
								[t, 0],
								[0, t],
								[-t, 0],
								[0, -t],
							];
				return (
					<Clip frame={frame}>
						<g fill="none">
							{levels
								.filter((level) => Math.abs(level - touching) > 0.12)
								.map((level) => (
									<path
										key={level}
										d={oval(level)}
										stroke={pencil}
										opacity={0.35}
									/>
								))}
							<path
								d={`M${frame.left} ${y(0)}H${frame.right}M${x(0)} ${frame.top}V${frame.bottom}`}
								stroke={pencil}
								opacity={0.75}
							/>
							<path
								d={`${linePath(region.map(at))}Z`}
								fill={color}
								fillOpacity={0.16}
								stroke={color}
								strokeWidth={2.25}
								strokeLinejoin="round"
							/>
							<path
								d={linePath(trail[method].map((p) => at([p.x, p.y])))}
								stroke={pencil}
								strokeWidth={1.6}
								strokeDasharray="2 3"
							/>
							{touching > 0 && (
								<path
									d={oval(touching)}
									stroke={blue}
									strokeWidth={2}
									strokeDasharray="5 3"
								/>
							)}
						</g>
						<circle
							cx={x(center[0])}
							cy={y(center[1])}
							r={4.7}
							fill={paper}
							stroke={blue}
							strokeWidth={2.2}
						/>
						<circle
							cx={x(beta[0])}
							cy={y(beta[1])}
							// Leaves the OLS ring showing once the fit reaches it.
							r={touching > 0 ? 6.3 : 3}
							fill={ink}
							stroke={paper}
							strokeWidth={touching > 0 ? 2 : 0}
						/>
					</Clip>
				);
			}}
		</Plot>
	);
}

export function Geometry() {
	const [t, move] = useState(1.05);
	// Phones show one region at a time.
	const [shown, show] = useState(1);
	const [ridge, lasso] = methods.map((method) => constrained(method, t));
	const pair = ([a, b]: readonly number[]) => `(${fmt(a, 2)},\\,${fmt(b, 2)})`;
	return (
		<FigureFrame
			number={4}
			title="Why does Lasso reach zero?"
			resetLabel="Reset radius"
			reset={() => {
				move(1.05);
				show(1);
			}}
			caption={
				lasso.beta[1] === 0 ? (
					<>
						{shown === 0 && (
							<span className="@lg:hidden">
								<Lead>Ridge keeps both coefficients.</Lead> Switch to Lasso at
								this same radius to see why the corner matters.{" "}
							</span>
						)}
						<span className={shown === 0 ? "hidden @lg:inline" : undefined}>
							<Lead>Look at the Lasso diamond’s right corner.</Lead> That’s
							where the smallest possible loss contour meets the diamond.{" "}
						</span>
						Lasso sets <Tex>{"\\beta_2=0"}</Tex> while Ridge keeps{" "}
						<Tex>{`\\beta_2\\approx${fmt(ridge.beta[1], 2)}`}</Tex>.
					</>
				) : lasso.lambda === 0 ? (
					<>
						<Lead>Both regions contain the best fit.</Lead> The constraint no
						longer changes the answer. Reduce the radius to see the two
						solutions separate.
					</>
				) : ridge.lambda === 0 ? (
					<>
						<Lead>Ridge reaches the best fit first.</Lead> The circle contains
						the OLS solution. The diamond of the same radius covers less, so it
						still holds Lasso back.
					</>
				) : (
					<>
						<Lead>Both coefficients are active.</Lead> Shrink the radius until
						the Lasso solution reaches the horizontal axis. Watch what happens
						to the Ridge solution.
					</>
				)
			}
			details={
				<Workings>
					<p>
						This two-feature example uses the same loss for both methods,
						centered at <Tex>{`(${center.join(",\\,")})`}</Tex>. Each gray curve
						joins coefficients with equal loss. The shaded regions show the
						allowed coefficients for radius <Tex>t</Tex>.
					</p>
					<Equation>
						{
							"\\begin{aligned}\\text{Ridge}\\quad\\beta_1^2+\\beta_2^2&\\le t^2\\\\\\text{Lasso}\\quad|\\beta_1|+|\\beta_2|&\\le t\\end{aligned}"
						}
					</Equation>
					<p>
						The radius controls the constraint directly. Once a region leaves
						out the OLS fit, a smaller radius means a stronger penalty. Equal
						radii need not correspond to equal penalties. At{" "}
						<Tex>{`t=${fmt(t, 2)}`}</Tex>, the penalties that give these fits
						are
					</p>
					<Equation>{`${weight("Ridge", ridge.lambda)}\\qquad${weight("Lasso", lasso.lambda)}.`}</Equation>
				</Workings>
			}
			next={{ label: "Follow more coefficients" }}
		>
			<div className="@lg:hidden">
				<Options label="Region" names={methods} active={shown} select={show} />
			</div>
			<Legend
				items={[
					[blue, "OLS", "ring"],
					[blue, "Touching contour", "dash"],
					[ink, "Constrained fit", "dot"],
					[pencil, "Other radii", "dash"],
				]}
			/>
			<div className="grid gap-x-4 @lg:grid-cols-2">
				{methods.map((method, i) => (
					<div
						key={method}
						data-region={method}
						className={i === shown ? undefined : "hidden @lg:block"}
					>
						<div
							className="mb-1 hidden text-center font-semibold @lg:block"
							style={{ color: inks[method] }}
						>
							{method}
						</div>
						<Region method={method} t={t} move={move} />
					</div>
				))}
			</div>
			<Readouts
				items={[
					["Ridge fit", pair(ridge.beta), green],
					["Lasso fit", pair(lasso.beta), purple],
				]}
			/>
			<Slider
				label={
					<>
						Radius <Tex>t</Tex>
					</>
				}
				name="Radius t"
				value={t}
				onChange={move}
				{...radius}
			/>
		</FigureFrame>
	);
}
