import { useState } from "react";
import { Stepper } from "@/registry/boosting/controls";
import {
	results,
	samples,
	testSize,
	trainAdaBoost,
} from "@/registry/boosting/model";
import { fmt } from "@/registry/boosting/plot";
import { FigureFrame } from "@/registry/figure-frame";
import {
	ink,
	pencil,
	primary,
	rose,
	rule,
} from "@/registry/visualization/colors";
import { Legend, Options } from "@/registry/visualization/controls";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";

const rounds = trainAdaBoost();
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
			caption={
				<>
					This one-split tree, or stump, splits at {axis} = {cut} and misses the
					circled points. Each marker’s area shows its current weight. In the
					next round, these {count} points together carry half the weight.
				</>
			}
			next={{ label: "Compare the two models" }}
		>
			<Legend
				items={[
					[primary, "Class −1", "square"],
					[rose, "Class +1", "dot"],
					[pencil, "Split", "dash"],
				]}
			/>
			<Canvas>
				{(width) => {
					const small = width < 460,
						height = small ? 261 : 280;
					const x = (v: number) => 24 + ((width - 34) * v) / 10;
					const y = (v: number) => height - 22 - ((height - 28) * v) / 10;
					const vertical = axis === "x";
					const high = positiveAbove ? rose : primary,
						low = positiveAbove ? primary : rose;
					return (
						<Drawing
							width={width}
							height={height}
							label={`Round ${round}. Predict class ${positiveAbove ? "+1" : "−1"} above ${axis} = ${cut}. Misclassified points (x, y): ${samples
								.filter((_, i) => missed[i])
								.map((p) => `(${p.x}, ${p.y})`)
								.join(", ")}.`}
						>
							<rect
								x={x(0)}
								y={vertical ? y(10) : y(cut)}
								width={x(vertical ? cut : 10) - x(0)}
								height={y(0) - y(vertical ? 10 : cut)}
								fill={low}
								opacity=".075"
							/>
							<rect
								x={x(vertical ? cut : 0)}
								y={y(10)}
								width={x(10) - x(vertical ? cut : 0)}
								height={y(vertical ? 0 : cut) - y(10)}
								fill={high}
								opacity=".075"
							/>
							{[0, 2, 4, 6, 8, 10].map((v) => (
								<g key={v}>
									<path
										d={`M${x(v)} ${y(0)}V${y(10)} M${x(0)} ${y(v)}H${x(10)}`}
										stroke={rule}
									/>
									<Label size={12} color={pencil} x={x(v)} y={height - 9}>
										{v}
									</Label>
									<Label size={12} color={pencil} x={17} y={y(v)} anchor="end">
										{v}
									</Label>
								</g>
							))}
							<path
								d={
									vertical
										? `M${x(cut)} ${y(0)}V${y(10)}`
										: `M${x(0)} ${y(cut)}H${x(10)}`
								}
								stroke={pencil}
								strokeWidth={1.8}
								strokeDasharray="5 4"
							/>
							{samples.map((p, i) => {
								const area = weights[i] * (small ? 2260 : 3600),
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
												fill={primary}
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
						</Drawing>
					);
				}}
			</Canvas>
			<div className="flex flex-wrap justify-between mt-3 gap-1 text-xs @xs:text-sm">
				<strong>Weight of the {count} missed points</strong>
				<span className="font-mono">{fmt(error * 100, 1)}% → 50%</span>
			</div>
			<Stepper stumps round={round} max={rounds.length} update={setRound} />
		</FigureFrame>
	);
}

const squares = Array.from({ length: testSize }, (_, i) => i + 1);
const [forest, boost] = results;
export function Faces() {
	const [tab, setTab] = useState(0);
	const time = tab === 1;
	return (
		<FigureFrame
			number={5}
			title="Recognizing faces"
			resetLabel="Reset model comparison"
			reset={() => setTab(0)}
			caption={
				time
					? `On this split, one gradient boosting fit took about ${Math.round(boost.seconds / forest.seconds)} times as long as a random forest fit. Both used n_estimators = 100, which means different tree counts here.`
					: `The random forest correctly classified ${forest.correct - boost.correct} more faces on this test split. Switch to training time to compare the cost of fitting each model.`
			}
			next={{ label: "Back to the first figure", target: 1 }}
		>
			<Options
				label="Metric"
				names={["Test accuracy", "Training time"]}
				active={tab}
				select={setTab}
			/>
			<div className="flex justify-between text-xs @xs:text-sm">
				<strong>Olivetti faces</strong>
				<span className="text-muted-foreground">
					320 train · {testSize} test
				</span>
			</div>
			{results.map(({ name, correct, seconds }, i) => {
				const color = i === 0 ? primary : rose;
				return (
					<div key={name} className="mt-5 space-y-2">
						<div className="flex justify-between items-center">
							<strong>{name}</strong>
							<span className="font-mono text-lg @lg:text-xl" style={{ color }}>
								{time
									? seconds >= 60
										? `${Math.floor(seconds / 60)}m ${seconds % 60}s`
										: `${seconds}s`
									: `${fmt((100 * correct) / testSize)}%`}
							</span>
						</div>
						{time ? (
							<div className="h-4 rounded-xs bg-muted">
								<div
									className="h-full rounded-xs"
									style={{
										backgroundColor: color,
										width: `${(100 * seconds) / boost.seconds}%`,
									}}
								/>
							</div>
						) : (
							<div
								aria-hidden="true"
								className="grid grid-cols-20 @lg:grid-cols-40 gap-0.5 @xs:gap-1"
							>
								{squares.map((n) => (
									<span
										key={n}
										className="aspect-square rounded-xs"
										style={{
											backgroundColor: n <= correct ? color : "var(--input)",
										}}
									/>
								))}
							</div>
						)}
						<div className="text-muted-foreground text-xs @lg:text-sm">
							{time
								? `${seconds} seconds per fit`
								: `${correct} correct · ${testSize - correct} incorrect`}
						</div>
					</div>
				);
			})}
			<p className="mt-4 border-t pt-3 text-xs @lg:text-sm text-muted-foreground">
				{time
					? "Mean time per fit over seven runs on the author’s machine. The bars share a linear scale."
					: "Each square represents one test prediction. Filled squares count correct answers, grouped by outcome."}
			</p>
		</FigureFrame>
	);
}
