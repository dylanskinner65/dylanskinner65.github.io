import { useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import {
	ols,
	predict,
	residuals as residualsOf,
	rss,
	sample,
} from "@/registry/linear/model";
import { FitLine, Lead, Scatter } from "@/registry/linear/scatter";
import { Tex } from "@/registry/tex";
import {
	blue,
	green,
	ink,
	paper,
	purple,
} from "@/registry/visualization/colors";
import { Options, Readouts, Slider } from "@/registry/visualization/controls";
import { Clip } from "@/registry/visualization/drawing";
import { fmt } from "@/registry/visualization/format";
import { Legend } from "@/registry/visualization/legend";
import { PlotTooltip } from "@/registry/visualization/plot-label";
import { clamp } from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";

const errors = residualsOf(ols);
const least = rss(ols);
const positive = errors.reduce((sum, e) => sum + Math.max(0, e), 0);
const inkOf = (i: number) => (errors[i] > 0 ? purple : green);
const modes = ["Residuals", "One square", "All squares"];

export function Residuals() {
	const [mode, choose] = useState(1);
	const [index, select] = useState(15);
	const { x, y } = sample[index];
	const error = errors[index];
	const color = inkOf(index);
	const number = index + 1;
	const side = error > 0 ? "above" : "below";
	const share = <Tex>{`${fmt((100 * error ** 2) / least, 2)}\\%`}</Tex>;
	const symbol = `\\tilde\\varepsilon_{${number}}`;
	return (
		<FigureFrame
			number={2}
			title="Why square the errors?"
			resetLabel="Reset residuals"
			reset={() => {
				choose(1);
				select(15);
			}}
			caption={
				[
					<>
						<Lead>The errors cancel.</Lead> The residuals above the fitted line
						add up to <Tex>{fmt(positive, 2)}</Tex> and those below add up to{" "}
						<Tex>{fmt(-positive, 2)}</Tex>. Their sum is <Tex>{0}</Tex>, so we
						square each one before adding.
					</>,
					<>
						<Lead>One point, one contribution.</Lead> Observation{" "}
						<Tex>{number}</Tex> sits <Tex>{fmt(Math.abs(error), 2)}</Tex> {side}{" "}
						the fitted line. Its square accounts for {share} of the total error.
					</>,
					<>
						<Lead>The squares add up to the RSS.</Lead> Observation{" "}
						<Tex>{number}</Tex> covers {share} of the total area. No other
						straight line makes that total smaller.
					</>,
				][mode]
			}
			details={
				<Workings>
					<p>
						Tap a point or move the slider to inspect it. Each square uses the
						vertical gap as its side length.
					</p>
					<Equation>{`\\begin{aligned}${symbol}&=y_{${number}}-\\tilde y_{${number}}\\\\&\\approx${fmt(y, 4)}-${fmt(predict(ols, x), 4)}\\\\&\\approx${fmt(error, 4)}\\end{aligned}`}</Equation>
					<Equation>{`${symbol}^2\\approx${fmt(error ** 2, 2)}`}</Equation>
					<p>
						Add all <Tex>{sample.length}</Tex> squares to get{" "}
						<Tex>{`\\mathrm{RSS}\\approx${fmt(least, 2)}`}</Tex>.
					</p>
				</Workings>
			}
			next={{ label: "Compare the solvers" }}
		>
			<Options
				label="What to draw"
				names={modes}
				active={mode}
				select={choose}
			/>
			<Legend
				items={[
					[purple, "Above the line", "dot"],
					[green, "Below the line", "dot"],
					[blue, "Least squares"],
				]}
			/>
			<Scatter
				bottom={-3}
				top={36}
				ticks={[0, 10, 20, 30]}
				height={[256, 320]}
				label={`Observation ${number} is at x = ${fmt(x, 2)}, ${fmt(Math.abs(error), 2)} ${side} the least-squares line. Its squared residual is ${fmt(error ** 2, 2)} out of ${fmt(least, 2)}.`}
				pick={(point) => select(clamp(Math.round(point.x * 4.9), 0, 49))}
				color={inkOf}
				opacity={(i) => (i === index ? 1 : mode === 1 ? 0.4 : 0.75)}
				overlay={(frame) => {
					const ends = [frame.y(y), frame.y(predict(ols, x))];
					return (
						<PlotTooltip
							frame={frame}
							x={frame.x(x)}
							y={Math.min(...ends)}
							bottom={Math.max(...ends)}
						>
							<span style={{ color }} className="text-sm">
								<Tex>{`${symbol}=${fmt(error, 2)}`}</Tex>
							</span>
						</PlotTooltip>
					);
				}}
			>
				{(frame) => (
					<>
						<Clip frame={frame}>
							{sample.map((p, i) => {
								const from = frame.y(p.y),
									to = frame.y(predict(ols, p.x)),
									chosen = i === index,
									length = Math.abs(from - to);
								return (
									<g key={p.x} color={inkOf(i)} stroke="currentColor">
										{(mode === 2 || (mode === 1 && chosen)) && (
											// The line rises, so left of a point above it and right
											// of a point below it the square never crosses the line.
											<rect
												x={frame.x(p.x) - (errors[i] > 0 ? length : 0)}
												y={Math.min(from, to)}
												width={length}
												height={length}
												fill="currentColor"
												fillOpacity={chosen ? 0.25 : 0.08}
												strokeOpacity={chosen ? 1 : 0.55}
												strokeWidth={chosen ? 1.9 : 1}
											/>
										)}
										<path
											d={`M${frame.x(p.x)} ${from}V${to}`}
											strokeWidth={chosen ? 2.8 : 1.4}
											opacity={chosen ? 1 : 0.5}
										/>
									</g>
								);
							})}
						</Clip>
						<FitLine frame={frame} line={ols} color={blue} />
						<circle
							cx={frame.x(x)}
							cy={frame.y(y)}
							r={7}
							fill={paper}
							stroke={color}
							strokeWidth={1.5}
						/>
					</>
				)}
			</Scatter>
			<Readouts
				items={[
					["Residual", fmt(error, 2), color],
					["Its square", fmt(error ** 2, 2), color],
					["RSS", fmt(least, 2), ink],
				]}
			/>
			<Slider
				label="Observation"
				value={number}
				min={1}
				max={50}
				step={1}
				format={String}
				onChange={(v) => select(v - 1)}
			/>
		</FigureFrame>
	);
}
