import { useState } from "react";
import { FaceComparison } from "@/registry/boosting/faces";
import { results, samples, trainAdaBoost } from "@/registry/boosting/model";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import { blue, ink, pencil, rose } from "@/registry/visualization/colors";
import { Stepper } from "@/registry/visualization/controls";
import { fmt } from "@/registry/visualization/format";
import { Legend } from "@/registry/visualization/legend";
import { MathText, math } from "@/registry/visualization/math-text";
import { Plot } from "@/registry/visualization/plot";
import { isNarrow } from "@/registry/visualization/scale";

const rounds = trainAdaBoost();
const evens = [0, 2, 4, 6, 8, 10];

export function Weights() {
	const [round, setRound] = useState(1);
	const { missed, weights, axis, cut, positiveAbove, error } =
		rounds[round - 1];
	const count = missed.filter(Boolean).length;
	return (
		<FigureFrame
			number={4}
			title="Which points matter most?"
			resetLabel="Reset AdaBoost example"
			reset={() => setRound(1)}
			caption={`This one-split tree, or stump, splits at $${axis}=${cut}$ and misses the circled points. Each marker’s area shows its current weight. In the next round, these $${count}$ points together carry half the weight.`}
			next={{ label: "Compare the two models" }}
		>
			<Legend
				renderLabel={math}
				items={[
					[blue, "Class $-1$", "square"],
					[rose, "Class $+1$", "dot"],
					[pencil, "Split", "dash"],
				]}
			/>
			<Plot
				x={{ domain: [0, 10], ticks: evens }}
				y={{ domain: [0, 10], ticks: evens }}
				height={[261, 280]}
				margin={{ top: 9, right: 12, bottom: 25, left: 28 }}
				label={`Round ${round}. Predict class ${positiveAbove ? "+1" : "−1"} above ${axis} = ${cut}. Misclassified points (x, y): ${samples
					.filter((_, i) => missed[i])
					.map((p) => `(${p.x}, ${p.y})`)
					.join(", ")}.`}
			>
				{({ width, x, y, left, right, top, bottom }) => {
					const across = axis === "x" ? x(cut) : right,
						down = axis === "x" ? top : y(cut);
					const [low, high] = positiveAbove ? [blue, rose] : [rose, blue];
					return (
						<>
							<path
								d={`M${left} ${bottom}V${down}H${across}V${bottom}Z`}
								fill={low}
								opacity=".075"
							/>
							<path
								d={
									axis === "x"
										? `M${across} ${top}H${right}V${bottom}H${across}Z`
										: `M${left} ${top}H${right}V${down}H${left}Z`
								}
								fill={high}
								opacity=".075"
							/>
							<path
								d={
									axis === "x"
										? `M${across} ${top}V${bottom}`
										: `M${left} ${down}H${right}`
								}
								stroke={pencil}
								strokeWidth={1.8}
								strokeDasharray="5 4"
							/>
							{samples.map((p, i) => {
								const area = weights[i] * (isNarrow(width) ? 2260 : 3600),
									r = Math.sqrt(area / Math.PI),
									side = Math.sqrt(area);
								return (
									<g
										key={`${p.x}-${p.y}`}
										transform={`translate(${x(p.x)} ${y(p.y)})`}
									>
										{p.positive ? (
											<circle r={r} fill={rose} />
										) : (
											<rect
												x={-side / 2}
												y={-side / 2}
												width={side}
												height={side}
												rx={1}
												fill={blue}
											/>
										)}
										{missed[i] && (
											<circle
												r={r + 4}
												fill="none"
												stroke={ink}
												strokeWidth={1.5}
											/>
										)}
									</g>
								);
							})}
						</>
					);
				}}
			</Plot>
			<div className="flex flex-wrap justify-between mt-3 gap-1 text-xs @xs:text-sm">
				<strong>
					<MathText>{`Weight of the $${count}$ missed points`}</MathText>
				</strong>
				<Tex>{`${fmt(error * 100, 1)}\\% \\to 50\\%`}</Tex>
			</div>
			<Stepper
				value={round}
				min={1}
				max={rounds.length}
				onChange={setRound}
				text={`Round $${round}$ of $${rounds.length}$`}
				previous="Previous stump"
				next="Next stump"
			/>
		</FigureFrame>
	);
}

const [forest, boost] = results;
export function Faces() {
	return (
		<FaceComparison
			models={[
				{ ...forest, color: blue },
				{ ...boost, color: rose },
			]}
			captions={{
				accuracy: `The random forest correctly classified $${forest.correct - boost.correct}$ more faces on this test split. Switch to training time to compare the cost of fitting each model.`,
				time: (
					<>
						On this split, one gradient boosting fit took about{" "}
						<Tex>{Math.round(boost.seconds / forest.seconds)}</Tex> times as
						long as a random forest fit. Both used{" "}
						<code>n_estimators = 100</code>, which means different tree counts
						here.
					</>
				),
			}}
		/>
	);
}
