import { useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import { fits, names } from "@/registry/selection/model";
import { Tex } from "@/registry/tex";
import {
	blue,
	green,
	ink,
	orange,
	pencil,
} from "@/registry/visualization/colors";
import { Readouts, Stepper } from "@/registry/visualization/controls";
import { Label } from "@/registry/visualization/drawing";
import { fmt } from "@/registry/visualization/format";
import { Interval } from "@/registry/visualization/interval";
import { Legend } from "@/registry/visualization/legend";
import { Plot } from "@/registry/visualization/plot";
import { Equation, Workings } from "@/registry/visualization/workings";

const f = (value: number) => fmt(value, 2);

export function Steps() {
	const [k, set] = useState(0);
	const fit = fits[k];
	const candidate = fit.features.find(
		(feature) =>
			!fits[k + 1]?.features.some((other) => other.index === feature.index) &&
			k < fits.length - 1,
	);
	const test = candidate?.index;
	const captions = [
		"The interval for the Europe indicator includes $0$. Try dropping that indicator and see whether the smaller model lowers both scores.",
		"Both scores fell. Acceleration is the next candidate. Watch what happens to the other estimates when you remove it.",
		"Now try removing cylinders. Rounding AIC to a whole number will hide what happens next.",
		"Removing cylinders raises AIC by $0.44$ and lowers BIC by $3.53$. AIC slightly favors keeping cylinders. BIC favors the smaller model.",
	];
	return (
		<FigureFrame
			number={2}
			title="Which feature goes next?"
			resetLabel="Restore all features"
			reset={() => set(0)}
			caption={captions[k]}
			details={
				<Workings>
					<p>
						Each dot shows the fitted MPG change per standard deviation of a
						feature, holding the others fixed. The bars show nominal{" "}
						<Tex>{"95\\%"}</Tex> confidence intervals. These fits use all{" "}
						<Tex>392</Tex> cars.
					</p>
					{candidate ? (
						<p>
							{names[candidate.index]} has the largest slope <Tex>p</Tex>-value,{" "}
							<Tex>{candidate.p.toFixed(3)}</Tex>. We can test the simpler model
							by refitting it.
						</p>
					) : (
						<p>
							Both criteria prefer smaller scores. BIC charges more for each
							additional coefficient here.
						</p>
					)}
					<Equation>{"\\mathrm{AIC}=-2\\log L+2k"}</Equation>
					<Equation>{"\\mathrm{BIC}=-2\\log L+k\\log n"}</Equation>
				</Workings>
			}
		>
			<Legend
				items={[
					[blue, "Estimate", "dot"],
					[orange, "Try removing", "square"],
					[pencil, "Zero", "dash"],
				]}
			/>
			<Plot
				x={{
					domain: [-7, 5],
					ticks: [-6, -3, 0, 3],
					title: "MPG per standard deviation",
				}}
				y={{ domain: [-0.5, 7.5], ticks: [] }}
				height={[287, 315]}
				margin={{ left: 105, top: 4, right: 8, bottom: 42 }}
				label={`${fit.features.length} features. AIC ${f(fit.aic)}, BIC ${f(fit.bic)}. ${fit.features.map(({ index, estimate, halfWidth }) => `${names[index]} ${f(estimate)}, 95% interval ${f(estimate - halfWidth)} to ${f(estimate + halfWidth)}`).join(". ")}`}
			>
				{({ x, y, top, bottom, right, width }) => (
					<>
						<line
							x1={x(0)}
							x2={x(0)}
							y1={top}
							y2={bottom}
							stroke={pencil}
							strokeDasharray="4 4"
						/>
						{[3, 5, 1, 7, 2, 0, 4, 6].map((j, row) => {
							const feature = fit.features.find((item) => item.index === j),
								gone = !feature,
								active = j === test,
								c = active ? orange : blue,
								t = y(7 - row);
							return (
								<g key={j}>
									{active && (
										<rect
											x={0}
											width={width}
											height={29}
											y={t - 14.5}
											rx={5}
											fill={orange}
											opacity=".09"
										/>
									)}
									<Label
										x={4}
										y={t}
										anchor="start"
										size={12}
										color={gone ? pencil : active ? orange : ink}
										weight={active ? 650 : 500}
									>
										{names[j]}
									</Label>
									{gone ? (
										<Label
											x={right}
											y={t}
											anchor="end"
											color={pencil}
											size={12}
										>
											Removed
										</Label>
									) : (
										<Interval
											axis="x"
											at={t}
											low={x(feature.estimate - feature.halfWidth)}
											high={x(feature.estimate + feature.halfWidth)}
											value={x(feature.estimate)}
											color={c}
											mark={active ? "square" : "dot"}
											radius={3.7}
										/>
									)}
								</g>
							);
						})}
					</>
				)}
			</Plot>
			<Readouts
				items={[
					["Features", String(fit.features.length), ink],
					["AIC", f(fit.aic), k === 3 ? orange : ink],
					["BIC", f(fit.bic), k ? green : ink],
				]}
			/>
			<Stepper
				value={k}
				max={fits.length - 1}
				text={`Fit $${k + 1}$ of $4$`}
				previous="Restore previous feature"
				next={
					["Drop Europe", "Drop acceleration", "Drop cylinders", "Restart"][k]
				}
				onChange={set}
			/>
		</FigureFrame>
	);
}
