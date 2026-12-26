import { useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import { outcomes } from "@/registry/tree/drawing";
import { green, pencil } from "@/registry/visualization/colors";
import { BarOptions, Options, Slider } from "@/registry/visualization/controls";
import { fmt, signed } from "@/registry/visualization/format";
import { Legend } from "@/registry/visualization/legend";
import { MathText } from "@/registry/visualization/math-text";
import { Equation, Workings } from "@/registry/visualization/workings";
import { compareSplits, type Split } from "@/registry/xgboost/model";
import { SplitTree } from "@/registry/xgboost/tree";

const columns = [
	["F_\\ell", "F, sum of slopes"],
	["H_\\ell", "H, sum of curvatures"],
	["w_\\ell^*", "Optimal leaf weight"],
	["B_\\ell", "Benefit before leaf cost"],
] as const;

function Work({
	split: { yes, no, parent, name, gain },
	second,
	lambda,
	gamma,
	setLambda,
	setGamma,
}: {
	split: Split;
	second: boolean;
	lambda: number;
	gamma: number;
	setLambda: (v: number) => void;
	setGamma: (v: number) => void;
}) {
	return (
		<Workings open>
			<p>
				<MathText>
					{second
						? "The first tree split on chest pain with $\\lambda=1$ and $\\gamma=0.40$. Patients $1,2,5$ now have a score of $+0.75$. Patients $3,4,6$ have $-0.25$."
						: "All $6$ patients start at $s_i=0$. Use $y_i=+1$ for a heart attack and $y_i=-1$ otherwise."}
				</MathText>
			</p>
			<div className="flex flex-wrap justify-evenly gap-x-3">
				<Equation>{"F_\\ell=\\sum_{i\\in I_\\ell}g_i"}</Equation>
				<Equation>{"H_\\ell=\\sum_{i\\in I_\\ell}h_i"}</Equation>
			</div>
			<p>
				<MathText>
					{
						"Add up the slopes and curvatures within each leaf. The best update $w_\\ell^*$ lowers the quadratic objective by $B_\\ell$ before the leaf cost."
					}
				</MathText>
			</p>
			<div className="flex flex-wrap justify-evenly gap-x-3">
				<Equation>{"w_\\ell^*=-\\frac{F_\\ell}{H_\\ell+\\lambda}"}</Equation>
				<Equation>{"B_\\ell=\\frac{F_\\ell^2}{2(H_\\ell+\\lambda)}"}</Equation>
			</div>
			<table
				aria-label="Leaf calculations"
				className="w-full table-fixed border-t text-right text-xs @xs:text-sm @lg:text-base [&_th:first-child]:text-left [&_th]:font-normal [&_tr]:border-b [&_th]:py-2 [&_td]:py-2 [&_td]:text-foreground"
			>
				<thead>
					<tr>
						<th scope="col">Leaf</th>
						{columns.map(([symbol, label]) => (
							<th key={symbol} scope="col" aria-label={label}>
								<Tex>{symbol}</Tex>
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{[yes, no, parent].map(({ F, H, w, benefit }, i) => {
						const title = ["Yes", "No", "Parent"][i];
						return (
							<tr key={title} className="last:bg-muted">
								<th scope="row">{title}</th>
								{[F, H, w, benefit].map((v, j) => (
									<td key={columns[j][0]}>
										<Tex>{fmt(v)}</Tex>
									</td>
								))}
							</tr>
						);
					})}
				</tbody>
			</table>
			<div className="border-b pb-3">
				<div className="flex items-center justify-between">
					<strong className="text-foreground">Net gain</strong>
					{name}?
				</div>
				<Equation>
					{"B_{\\mathrm{yes}}+B_{\\mathrm{no}}-B_{\\mathrm{parent}}-\\gamma"}
				</Equation>
				<div className="flex flex-wrap items-baseline justify-center gap-x-2 text-foreground">
					<Tex>{`${fmt(yes.benefit)} + ${fmt(no.benefit)} - ${fmt(parent.benefit)} - ${fmt(gamma, 2)}`}</Tex>
					<span className="w-full text-center text-lg text-primary @lg:w-auto">
						<Tex>{`\\approx ${signed(gain)}`}</Tex>
					</span>
				</div>
			</div>
			<div>
				<Slider
					label={<MathText>{"Weight penalty $\\lambda$"}</MathText>}
					name="Weight penalty lambda"
					value={lambda}
					max={5}
					step={0.1}
					onChange={setLambda}
				/>
				<Slider
					label={<MathText>{"Extra leaf cost $\\gamma$"}</MathText>}
					name="Extra leaf cost gamma"
					value={gamma}
					max={1.5}
					step={0.05}
					onChange={setGamma}
				/>
			</div>
			<p className="text-xs">
				A split adds one leaf, so we pay its cost once. Only the proposed tree
				changes. Values are rounded for display.
			</p>
		</Workings>
	);
}

function explanation(split: Split, second: boolean, defaults: boolean) {
	const { name, gain, no } = split;
	if (defaults && second) {
		if (name === "Male" || name === "Exercises")
			return `Patient $3$ now shares a leaf with patient $${name === "Male" ? 5 : 2}$. Both had a heart attack. The new tree would raise both scores by $${fmt(no.w, 2)}$, enough to flip the sign of patient $3$’s score.`;
		return "Patient $3$ had a heart attack but got a negative score. Either winning question pairs $3$ with another positive case. Chest pain would group $3$ with $4$ and $6$ again.";
	}
	if (defaults && name === "Chest pain")
		return "Each blue dot marks the best update for its leaf. Patient $3$ gets $-0.25$ even though they had a heart attack. Would you ask the same question on the next tree?";
	return `${name} gives a net gain of $${signed(gain)}$. ${gain > 0 ? "This split improves the objective." : "This split doesn’t improve the objective."}`;
}

export function Gain() {
	const [round, setRound] = useState(0),
		[question, select] = useState(0);
	const [lambda, setLambda] = useState(1),
		[gamma, setGamma] = useState(0.4);
	const second = round === 1;
	const { splits, best, winners } = compareSplits(second, lambda, gamma);
	const split = splits[question];
	// Zero stays in the middle, with a little room past the longest bar.
	const reach = 1.04 * Math.max(0.8, ...splits.map((s) => Math.abs(s.gain)));
	const answer =
		best <= 0
			? "Keep one leaf."
			: winners.join(" and ") + (winners.length > 1 ? " tie." : " wins.");
	return (
		<FigureFrame
			number={4}
			title="Which split wins now?"
			resetLabel="Reset split comparison"
			reset={() => {
				setRound(0);
				select(0);
				setLambda(1);
				setGamma(0.4);
			}}
			caption={
				<>
					<strong className="text-foreground">{answer}</strong>{" "}
					<MathText>
						{best <= 0
							? "No split pays for the extra leaf."
							: explanation(split, second, lambda === 1 && gamma === 0.4)}
					</MathText>
				</>
			}
			details={
				<Work {...{ split, second, lambda, gamma, setLambda, setGamma }} />
			}
			next={{ label: "Compare the models" }}
		>
			<Legend items={outcomes} />
			<Options
				label="Boosting stage"
				names={["First tree", "Next tree"]}
				active={round}
				select={setRound}
			/>
			<SplitTree split={split} />
			<BarOptions
				label="Net gain by question"
				hint="Choose a split to inspect"
				valueName="net gain"
				domain={[-reach, reach]}
				items={splits.map(({ name, gain }) => ({ name, value: gain }))}
				format={signed}
				color={(gain) => (gain < 0 ? pencil : green)}
				active={question}
				select={select}
			/>
		</FigureFrame>
	);
}
