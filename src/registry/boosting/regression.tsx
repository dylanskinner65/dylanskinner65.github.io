import { useState } from "react";
import {
	baseline,
	lastRound,
	observed,
	rates,
	train,
} from "@/registry/boosting/model";
import { ErrorPlot, FitPlot } from "@/registry/boosting/plot";
import { useBoosting } from "@/registry/boosting/session";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import { blue, ink, pencil, rose } from "@/registry/visualization/colors";
import { Options, Stepper } from "@/registry/visualization/controls";
import { fmt as fixed } from "@/registry/visualization/format";
import { Legend } from "@/registry/visualization/legend";
import { MathText, math } from "@/registry/visualization/math-text";

const fmt = (v: number) => fixed(v, 2);
const runs = rates.map(train);
const reference = runs[rates.indexOf(baseline)];

function Term({
	label,
	value,
	color = ink,
}: {
	label: string;
	value: number;
	color?: string;
}) {
	return (
		<span className="text-center">
			<span className="block text-xs text-muted-foreground mb-1">
				<MathText>{label}</MathText>
			</span>
			<span style={{ color }}>
				<Tex>{fmt(value)}</Tex>
			</span>
		</span>
	);
}
export function Residuals() {
	const [phase, setPhase] = useState(0);
	const { point: i, update } = useBoosting();
	const a = reference[1],
		b = reference[2],
		step = a.correction[i] * baseline;
	const captions = [
		`For point $${i + 1}$, the first fit is $${fmt(Math.abs(a.residuals[i]))}$ ${a.residuals[i] > 0 ? "below" : "above"} the observed value. Select another dot to inspect its gap, or choose “Fit residuals” to see what the next tree learns.`,
		`The gaps are now the targets. At point $${i + 1}$, the new tree estimates a residual of $${fmt(a.correction[i])}$. We’ll take $60\\%$ of that step.`,
		`At point $${i + 1}$, the prediction moves from $${fmt(a.fit[i])}$ to $${fmt(b.fit[i])}$. Across all $18$ points, mean squared error falls from $${fmt(a.mse)}$ to $${fmt(b.mse)}$.`,
	];
	return (
		<FigureFrame
			number={1}
			title="What did the tree miss?"
			resetLabel="Reset residual example"
			reset={() => {
				setPhase(0);
				update({ point: 17 });
			}}
			caption={captions[phase]}
			next={{ label: "Add more trees", click: () => update({ round: 2 }) }}
		>
			<Options
				label="Correction step"
				names={["First fit", "Fit residuals", "Add tree"]}
				active={phase}
				select={setPhase}
			/>
			<Legend
				items={
					phase === 0
						? [
								[ink, "Observed", "dot"],
								[blue, "First fit"],
								[rose, "Residual"],
							]
						: phase === 1
							? [
									[rose, "Residual", "dot"],
									[blue, "New tree"],
								]
							: [
									[ink, "Observed", "dot"],
									[pencil, "Before", "dash"],
									[blue, "After"],
								]
				}
			/>
			<FitPlot
				mode={
					phase === 0
						? "gaps"
						: phase === 1
							? { residuals: a.residuals }
							: "sum"
				}
				series={
					phase === 2
						? [
								{ values: a.fit, color: pencil, dashed: true },
								{ values: b.fit, color: blue },
							]
						: [{ values: phase === 0 ? a.fit : a.correction, color: blue }]
				}
			/>
			<div className="flex justify-center items-end gap-2 @xs:gap-4 @xs:text-base @lg:text-lg mt-3">
				{phase === 0 ? (
					<>
						<Term label="Observed" value={observed[i]} />
						<Tex>-</Tex>
						<Term label="Prediction" value={a.fit[i]} color={blue} />
						<Tex>=</Tex>
						<Term label="Residual" value={a.residuals[i]} color={rose} />
					</>
				) : phase === 1 ? (
					<>
						<Term label="Step size $\alpha$" value={baseline} />
						<Tex>\times</Tex>
						<Term label="Tree output" value={a.correction[i]} color={blue} />
						<Tex>\approx</Tex>
						<Term label="Correction" value={step} color={rose} />
					</>
				) : (
					<>
						<Term label="First fit" value={a.fit[i]} />
						<Tex>{step < 0 ? "-" : "+"}</Tex>
						<Term label="Correction" value={Math.abs(step)} color={rose} />
						<Tex>\approx</Tex>
						<Term label="New fit" value={b.fit[i]} color={blue} />
					</>
				)}
			</div>
		</FigureFrame>
	);
}

export function Ensemble({ compare = false }: { compare?: boolean }) {
	const { round, point, update } = useBoosting();
	const [rate, setRate] = useState(1);
	const run = compare ? runs[rate] : reference;
	const current = run[round];
	const other = compare ? reference[round] : run[Math.max(0, round - 1)];
	const showOther = compare ? rates[rate] !== baseline : round > 0;
	const otherColor = compare ? rose : pencil;
	const alpha = (v: number) => `$\\alpha=${v.toFixed(1)}$`;
	const label = compare ? alpha(rates[rate]) : "Current";
	const at = `point $${point + 1}$`;
	const caption =
		round === 0
			? `Before the first tree, every point gets the same prediction, the sample mean of $${fmt(current.fit[point])}$. Add a tree to see the first correction.`
			: compare
				? `At round $${round}$, ${at} has a prediction of $${fmt(current.fit[point])}$ with ${label}${showOther ? ` and $${fmt(other.fit[point])}$ with $\\alpha=0.6$. Both fits use the same training points.` : ". Choose another step size to compare it with $0.6$."}`
				: `Tree $${round}$ changes the prediction for ${at} from $${fmt(other.fit[point])}$ to $${fmt(current.fit[point])}$. Each round adds $60\\%$ of the new tree’s output. The lower curve tracks error across all $18$ training points.`;
	return (
		<FigureFrame
			number={compare ? 3 : 2}
			title={compare ? "How big a step?" : "One tree at a time"}
			resetLabel={
				compare ? "Reset learning rate example" : "Reset ensemble example"
			}
			reset={() => {
				update({ round: 2, point: 17 });
				setRate(1);
			}}
			caption={caption}
			next={{ label: compare ? "Explore AdaBoost" : "Compare learning rates" }}
		>
			{compare && (
				<Options
					label="Learning rate"
					names={rates.map(alpha)}
					accessibleName={(_, i) => `Learning rate ${rates[i].toFixed(1)}`}
					active={rate}
					select={setRate}
				/>
			)}
			<Legend
				renderLabel={math}
				items={
					showOther
						? [
								[ink, "Observed", "dot"],
								[otherColor, compare ? alpha(baseline) : "Previous", "dash"],
								[blue, label],
							]
						: [
								[ink, "Observed", "dot"],
								[blue, label],
							]
				}
			/>
			<FitPlot
				series={[
					...(showOther
						? [{ values: other.fit, color: otherColor, dashed: true }]
						: []),
					{ values: current.fit, color: blue },
				]}
			/>
			<div className="flex items-center justify-between mt-2 text-xs @xs:text-sm">
				<strong>Mean squared error</strong>
				<span>
					{compare && showOther && (
						<>
							<span className="sr-only">Learning rate {baseline} </span>
							<span style={{ color: rose }}>
								<Tex>{fixed(other.mse)}</Tex>
							</span>{" "}
							·{" "}
						</>
					)}
					<span className="sr-only">
						{compare ? `Learning rate ${rates[rate]}` : "Current"}{" "}
					</span>
					<span style={{ color: blue }}>
						<Tex>{fixed(current.mse)}</Tex>
					</span>
				</span>
			</div>
			<ErrorPlot
				series={[
					...(compare && showOther
						? [
								{
									values: reference.map((s) => s.mse),
									color: rose,
									dashed: true,
								},
							]
						: []),
					{ values: run.map((s) => s.mse), color: blue },
				]}
			/>
			<Stepper
				value={round}
				max={lastRound}
				onChange={(round) => update({ round })}
				text={`Round $${round}$`}
				previous="Previous round"
				next="Add tree"
				slider="Boosting round"
			/>
		</FigureFrame>
	);
}
