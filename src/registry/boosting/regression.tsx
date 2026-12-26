import { useState } from "react";
import { Stepper } from "@/registry/boosting/controls";
import {
	baseline,
	lastRound,
	observed,
	rates,
	train,
} from "@/registry/boosting/model";
import { ErrorPlot, FitPlot, fmt } from "@/registry/boosting/plot";
import { useBoosting } from "@/registry/boosting/session";
import { FigureFrame } from "@/registry/figure-frame";
import { ink, pencil, primary, rose } from "@/registry/visualization/colors";
import { Legend, Options } from "@/registry/visualization/controls";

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
			<span className="block text-xs text-muted-foreground font-sans mb-1">
				{label}
			</span>
			<span style={{ color }}>{fmt(value)}</span>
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
		`For point ${i + 1}, the first fit is ${fmt(Math.abs(a.residuals[i]))} ${a.residuals[i] > 0 ? "below" : "above"} the observed value. Select another dot to inspect its gap, or choose “Fit residuals” to see what the next tree learns.`,
		`The gaps are now the targets. At point ${i + 1}, the new tree estimates a residual of ${fmt(a.correction[i])}. We’ll take 60% of that step.`,
		`At point ${i + 1}, the prediction moves from ${fmt(a.fit[i])} to ${fmt(b.fit[i])}. Across all 18 points, mean squared error falls from ${fmt(a.mse)} to ${fmt(b.mse)}.`,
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
								[primary, "First fit"],
								[rose, "Residual"],
							]
						: phase === 1
							? [
									[rose, "Residual", "dot"],
									[primary, "New tree"],
								]
							: [
									[ink, "Observed", "dot"],
									[pencil, "Before", "dash"],
									[primary, "After"],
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
								{ values: b.fit, color: primary },
							]
						: [{ values: phase === 0 ? a.fit : a.correction, color: primary }]
				}
			/>
			<div className="flex justify-center items-end gap-2 @xs:gap-4 font-mono @xs:text-base @lg:text-lg mt-3">
				{phase === 0 ? (
					<>
						<Term label="Observed" value={observed[i]} />−
						<Term label="Prediction" value={a.fit[i]} color={primary} />=
						<Term label="Residual" value={a.residuals[i]} color={rose} />
					</>
				) : phase === 1 ? (
					<>
						<Term label="Step size α" value={baseline} />×
						<Term label="Tree output" value={a.correction[i]} color={primary} />
						≈<Term label="Correction" value={step} color={rose} />
					</>
				) : (
					<>
						<Term label="First fit" value={a.fit[i]} />
						{step < 0 ? "−" : "+"}
						<Term label="Correction" value={Math.abs(step)} color={rose} />≈
						<Term label="New fit" value={b.fit[i]} color={primary} />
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
	const label = compare ? `α = ${rates[rate].toFixed(1)}` : "Current";
	const caption =
		round === 0
			? `Before the first tree, every point gets the same prediction, the sample mean of ${fmt(current.fit[point])}. Add a tree to see the first correction.`
			: compare
				? `At round ${round}, point ${point + 1} has a prediction of ${fmt(current.fit[point])} with ${label}${showOther ? ` and ${fmt(other.fit[point])} with α = 0.6. Both fits use the same training points.` : ". Choose another step size to compare it with 0.6."}`
				: `Tree ${round} changes the prediction for point ${point + 1} from ${fmt(other.fit[point])} to ${fmt(current.fit[point])}. Each round adds 60% of the new tree’s output. The lower curve tracks error across all 18 training points.`;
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
					names={rates.map((r) => `α = ${r.toFixed(1)}`)}
					active={rate}
					select={setRate}
				/>
			)}
			<Legend
				items={
					showOther
						? [
								[ink, "Observed", "dot"],
								[otherColor, compare ? "α = 0.6" : "Previous", "dash"],
								[primary, label],
							]
						: [
								[ink, "Observed", "dot"],
								[primary, label],
							]
				}
			/>
			<FitPlot
				series={[
					...(showOther
						? [{ values: other.fit, color: otherColor, dashed: true }]
						: []),
					{ values: current.fit, color: primary },
				]}
			/>
			<div className="flex items-center justify-between mt-2 text-xs @xs:text-sm">
				<strong>Mean squared error</strong>
				<span className="font-mono">
					{compare && showOther && (
						<>
							<span className="sr-only">α = 0.6 </span>
							<span style={{ color: rose }}>{fmt(other.mse, 3)}</span> ·{" "}
						</>
					)}
					<span className="sr-only">{label} </span>
					<span className="text-primary">{fmt(current.mse, 3)}</span>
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
					{ values: run.map((s) => s.mse), color: primary },
				]}
			/>
			<Stepper
				round={round}
				max={lastRound}
				update={(round) => update({ round })}
			/>
		</FigureFrame>
	);
}
