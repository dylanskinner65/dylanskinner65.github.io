import { useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import {
	hint,
	type Line,
	ols,
	predict,
	rss,
	sample,
} from "@/registry/linear/model";
import { Action, FitLine, Lead, Scatter } from "@/registry/linear/scatter";
import { Tex } from "@/registry/tex";
import { ink, primary, purple } from "@/registry/visualization/colors";
import { Readouts, Slider } from "@/registry/visualization/controls";
import { fmt } from "@/registry/visualization/format";
import { DragHandle } from "@/registry/visualization/interaction";
import { Legend } from "@/registry/visualization/legend";
import { Equation, Workings } from "@/registry/visualization/workings";

const start: Line = { intercept: 4, slope: 2.25 };
const intercepts = { min: -5, max: 6, step: 0.01 };
const slopes = { min: 1.3, max: 3.5, step: 0.01 };
const least = rss(ols);

/** The labels share a width, so the two tracks line up when they stack. */
const name = (word: string, tex: string) => (
	<span className="inline-block min-w-20 @lg:min-w-0">
		{word} <Tex>{tex}</Tex>
	</span>
);

/** Only the fitted line is the minimum. Others can still round to its RSS. */
export function FitCaption({ line }: { line: Line }) {
	if (line.intercept === ols.intercept && line.slope === ols.slope)
		return (
			<>
				<Lead>That’s the minimum.</Lead> The residuals are still there. No other
				straight line makes their squared lengths add up to less.
			</>
		);
	const loss = rss(line);
	if (fmt(loss, 2) === fmt(least, 2))
		return (
			<>
				<Lead>Almost the minimum.</Lead> Your RSS also rounds to{" "}
				<Tex>{fmt(least, 2)}</Tex>, but its exact value is slightly higher.
				Press “Fit least squares” to close the gap.
			</>
		);
	const above = fmt(loss - least, 2);
	const next = hint(line);
	return (
		<>
			<Lead>How close are you?</Lead> Your RSS is{" "}
			{above === "0.00" ? (
				<>
					less than <Tex>{0.01}</Tex>
				</>
			) : (
				<Tex>{above}</Tex>
			)}{" "}
			above the minimum. Try moving the {next.end} handle {next.way}.
		</>
	);
}

export function Fit() {
	const [line, set] = useState(start);
	const { intercept, slope } = line;
	const end = predict(line, 10);
	const loss = rss(line);
	return (
		<FigureFrame
			number={1}
			title="Can you find the best fit?"
			resetLabel="Reset line"
			reset={() => set(start)}
			caption={<FitCaption line={line} />}
			details={
				<Workings>
					<p>
						The <Tex>{sample.length}</Tex> observations come from the Python
						example with NumPy seed <Tex>{100}</Tex>. For each point, subtract
						its fitted value and square the difference.
					</p>
					<Equation>{`\\mathrm{RSS}=\\sum_{i=1}^{50}(y_i-\\tilde y_i)^2\\approx${fmt(loss, 2)}`}</Equation>
					<p>
						The least-squares line reaches the smallest RSS, about{" "}
						<Tex>{fmt(least, 2)}</Tex>.
					</p>
					<Equation>{`\\hat y\\approx${fmt(ols.intercept, 4)}+${fmt(ols.slope, 4)}x`}</Equation>
				</Workings>
			}
			next={{ label: "Look at the errors" }}
		>
			<Legend
				items={[
					[ink, "Data", "dot"],
					[primary, "Your line"],
					[purple, "Residuals"],
				]}
			/>
			<Scatter
				bottom={-6}
				top={42}
				ticks={[0, 10, 20, 30, 40]}
				height={[256, 320]}
				label={`A line with intercept ${fmt(intercept, 2)} and slope ${fmt(slope, 2)} through ${sample.length} points. Its residual sum of squares is about ${fmt(loss, 2)}. The smallest possible is about ${fmt(least, 2)}.`}
				overlay={(frame) => (
					<>
						{/* Moving one end holds the other still, so both numbers change. */}
						<DragHandle
							frame={frame}
							axis="y"
							at={{ x: 0, y: intercept }}
							name="Left end of the line"
							valueText={fmt(intercept, 2)}
							color={primary}
							min={Math.max(intercepts.min, end - 10 * slopes.max)}
							max={Math.min(intercepts.max, end - 10 * slopes.min)}
							step={0.1}
							onChange={(v) => set({ intercept: v, slope: (end - v) / 10 })}
						/>
						<DragHandle
							frame={frame}
							axis="y"
							at={{ x: 10, y: end }}
							name="Right end of the line"
							valueText={fmt(end, 2)}
							color={primary}
							min={intercept + 10 * slopes.min}
							max={intercept + 10 * slopes.max}
							step={0.1}
							onChange={(v) => set({ intercept, slope: (v - intercept) / 10 })}
						/>
					</>
				)}
			>
				{(frame) => (
					<>
						{sample.map(({ x, y }) => (
							<path
								key={x}
								d={`M${frame.x(x)} ${frame.y(y)}V${frame.y(predict(line, x))}`}
								stroke={purple}
								strokeWidth={1.6}
								opacity={0.55}
							/>
						))}
						<FitLine frame={frame} line={line} color={primary} />
					</>
				)}
			</Scatter>
			<Readouts
				fitted
				items={[
					[
						"Your line",
						`\\tilde y=${fmt(intercept, 2)}+${fmt(slope, 2)}x`,
						primary,
					],
					["RSS", fmt(loss, 2), purple],
				]}
			/>
			<div className="grid gap-x-6 @lg:grid-cols-2">
				<Slider
					label={name("Intercept", "\\beta_0")}
					name="Intercept"
					value={intercept}
					onChange={(v) => set({ intercept: v, slope })}
					{...intercepts}
				/>
				<Slider
					label={name("Slope", "\\beta_1")}
					name="Slope"
					value={slope}
					onChange={(v) => set({ intercept, slope: v })}
					{...slopes}
				/>
			</div>
			<Action
				hint="Drag either end of the line or adjust the sliders."
				name="Fit least squares"
				act={() => set(ols)}
			/>
		</FigureFrame>
	);
}
