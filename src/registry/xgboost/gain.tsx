import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import { blue, rose } from "@/registry/visualization/colors";
import { Legend, Options, Slider } from "@/registry/visualization/controls";
import { fmt, signed } from "@/registry/visualization/format";
import { compareSplits, type Split } from "@/registry/xgboost/model";
import { SplitTree } from "@/registry/xgboost/tree";

function Words({ children }: { children: string }) {
	return (
		<span className="xgb-words">
			<Tex textOnly>{`\\text{${children}}`}</Tex>
		</span>
	);
}

function Work({
	split,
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
	const { yes, no, parent, name, gain } = split;
	const rows = [yes, no, parent];
	const columns = [
		["\\text{Leaf}", "Leaf"],
		["F_\\ell", "F, sum of slopes"],
		["H_\\ell", "H, sum of curvatures"],
		["w_\\ell^*", "Optimal leaf weight"],
		["B_\\ell", "Benefit before leaf cost"],
	] as const;
	const pair =
		"my-4 flex flex-wrap items-center justify-evenly gap-3 text-foreground";
	return (
		<details open className="group my-1">
			<summary className="flex w-fit min-h-11 cursor-pointer items-center gap-1 font-medium text-primary hover:underline [&::-webkit-details-marker]:hidden">
				Work through the numbers
				<ChevronDown
					aria-hidden="true"
					className="size-4 group-open:rotate-180"
				/>
			</summary>
			<div className="text-pretty text-sm @lg:text-base">
				<p>
					{second ? (
						<>
							<Words>The first tree split on chest pain with</Words>{" "}
							<Tex>{"\\lambda=1"}</Tex> <Words>and</Words>{" "}
							<Tex>{"\\gamma=0.40"}</Tex>. <Words>Patients</Words>{" "}
							<Tex>1,2,5</Tex> <Words>now have a score of</Words>{" "}
							<Tex>+0.75</Tex>. <Words>Patients</Words> <Tex>3,4,6</Tex>{" "}
							<Words>have</Words> <Tex>-0.25</Tex>.
						</>
					) : (
						<>
							<Words>All</Words> <Tex>{6}</Tex> <Words>patients start at</Words>{" "}
							<Tex>s_i=0</Tex>. <Words>Use</Words> <Tex>y_i=+1</Tex>{" "}
							<Words>for a heart attack and</Words> <Tex>y_i=-1</Tex>{" "}
							<Words>otherwise.</Words>
						</>
					)}
				</p>
				<div className={pair}>
					<Tex>{"\\displaystyle F_\\ell=\\sum_{i\\in I_\\ell}g_i"}</Tex>
					<Tex>{"\\displaystyle H_\\ell=\\sum_{i\\in I_\\ell}h_i"}</Tex>
				</div>
				<p>
					<Words>
						Add up the slopes and curvatures within each leaf. The best update
					</Words>{" "}
					<Tex>{"w_\\ell^*"}</Tex>{" "}
					<Words>lowers the quadratic objective by</Words>{" "}
					<Tex>{"B_\\ell"}</Tex> <Words>before the leaf cost.</Words>
				</p>
				<div className={pair}>
					<Tex>
						{"\\displaystyle w_\\ell^*=-\\frac{F_\\ell}{H_\\ell+\\lambda}"}
					</Tex>
					<Tex>
						{"\\displaystyle B_\\ell=\\frac{F_\\ell^2}{2(H_\\ell+\\lambda)}"}
					</Tex>
				</div>
				<table
					aria-label="Leaf calculations"
					className="my-5 w-full table-fixed border-t text-right text-xs @xs:text-sm @lg:text-base [&_th:first-child]:text-left [&_th]:font-normal [&_tr]:border-b [&_th]:py-2 [&_td]:py-2 [&_td]:text-foreground"
				>
					<thead>
						<tr>
							{columns.map(([c, label]) => (
								<th key={c} scope="col" aria-label={label}>
									<Tex>{c}</Tex>
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{rows.map(({ F, H, w, benefit }, i) => {
							const title = ["Yes", "No", "Parent"][i];
							return (
								<tr key={title} className="last:bg-muted">
									<th scope="row" aria-label={title}>
										<Tex textOnly>{`\\text{${title}}`}</Tex>
									</th>
									{[F, H, w, benefit].map((v, j) => (
										<td key={columns[j + 1][0]}>
											<Tex>{fmt(v)}</Tex>
										</td>
									))}
								</tr>
							);
						})}
					</tbody>
				</table>
				<div className="mb-2 border-b pb-3 text-foreground">
					<div className="flex items-center justify-between text-sm">
						<strong>
							<Words>Net gain</Words>
						</strong>
						<span className="text-muted-foreground">
							<Tex textOnly>{`\\text{${name}?}`}</Tex>
						</span>
					</div>
					<div className="my-2 text-center">
						<Tex>
							{
								"B_{\\mathrm{yes}}+B_{\\mathrm{no}}-B_{\\mathrm{parent}}-\\gamma"
							}
						</Tex>
					</div>
					<div className="flex flex-wrap justify-center items-baseline gap-x-2 gap-y-1 text-xs @xs:text-sm @lg:text-base">
						<Tex>{`${fmt(yes.benefit)} + ${fmt(no.benefit)} - ${fmt(parent.benefit)} - ${fmt(gamma, 2)}`}</Tex>
						<span className="w-full text-center text-lg text-primary @lg:w-auto">
							<Tex>{`\\approx ${signed(gain)}`}</Tex>
						</span>
					</div>
				</div>
				<Slider
					label={
						<>
							<Words>Weight penalty</Words> <Tex>{"\\lambda"}</Tex>
						</>
					}
					name="Weight penalty lambda"
					value={lambda}
					max={5}
					step={0.1}
					onChange={setLambda}
				/>
				<Slider
					label={
						<>
							<Words>Extra leaf cost</Words> <Tex>{"\\gamma"}</Tex>
						</>
					}
					name="Extra leaf cost gamma"
					value={gamma}
					max={1.5}
					step={0.05}
					onChange={setGamma}
				/>
				<p className="my-2 text-xs">
					<Words>
						A split adds one leaf, so we pay its cost once. Only the proposed
						tree changes. Values are rounded for display.
					</Words>
				</p>
			</div>
		</details>
	);
}

function explanation(split: Split, second: boolean, defaults: boolean) {
	const { name, gain, no } = split;
	if (defaults && second) {
		if (name === "Male" || name === "Exercises")
			return (
				<>
					Patient <Tex>{3}</Tex> now shares a leaf with patient{" "}
					<Tex>{name === "Male" ? 5 : 2}</Tex>. Both had a heart attack. The new
					tree would raise both scores by <Tex>{fmt(no.w, 2)}</Tex>, enough to
					flip the sign of patient <Tex>{3}</Tex>’s score.
				</>
			);
		return (
			<>
				Patient <Tex>{3}</Tex> had a heart attack but got a negative score.
				Either winning question pairs <Tex>{3}</Tex> with another positive case.
				Chest pain would group <Tex>{3}</Tex> with <Tex>{4}</Tex> and{" "}
				<Tex>{6}</Tex> again.
			</>
		);
	}
	if (defaults && name === "Chest pain")
		return (
			<>
				Each blue dot marks the best update for its leaf. Patient <Tex>{3}</Tex>{" "}
				gets <Tex>-0.25</Tex> even though they had a heart attack. Would you ask
				the same question on the next tree?
			</>
		);
	return (
		<>
			{name} gives a net gain of <Tex>{signed(gain)}</Tex>.{" "}
			{gain > 0
				? "This split improves the objective."
				: "This split doesn’t improve the objective."}
		</>
	);
}

export function Gain() {
	const [round, setRound] = useState(0),
		[question, select] = useState(0);
	const [lambda, setLambda] = useState(1),
		[gamma, setGamma] = useState(0.4);
	const second = round === 1;
	const { splits, best, winners } = compareSplits(second, lambda, gamma);
	const split = splits[question];
	const scale = 48 / Math.max(0.8, ...splits.map((s) => Math.abs(s.gain)));
	const answer =
		best <= 0
			? "Keep one leaf."
			: winners.join(" and ") + (winners.length > 1 ? " tie." : " wins.");
	return (
		<FigureFrame
			number={4}
			figureNumber={<Tex>{4}</Tex>}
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
					{best <= 0
						? "No split pays for the extra leaf."
						: explanation(split, second, lambda === 1 && gamma === 0.4)}
				</>
			}
			details={
				<Work {...{ split, second, lambda, gamma, setLambda, setGamma }} />
			}
			next={{ label: "Compare the models" }}
		>
			<Legend
				items={[
					[rose, "Heart attack", "dot"],
					[blue, "No heart attack", "square"],
				]}
			/>
			<Options
				label="Boosting stage"
				names={["First tree", "Next tree"]}
				active={round}
				select={setRound}
			/>
			<SplitTree split={split} />
			<fieldset className="border-t pt-3" aria-label="Net gain by question">
				<div className="mb-1 flex flex-wrap justify-between text-xs @lg:text-sm">
					<strong className="font-semibold">Net gain by question</strong>
					<span className="text-muted-foreground">
						Choose a split to inspect
					</span>
				</div>
				{splits.map(({ name, gain }, i) => (
					<button
						type="button"
						key={name}
						aria-label={`${name}, net gain ${signed(gain)}`}
						aria-pressed={i === question}
						onClick={() => select(i)}
						className="grid min-h-11 w-full cursor-pointer grid-cols-[30%_1fr_26%] items-center gap-x-1 rounded-md px-1 text-left text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground @xs:text-sm @lg:px-2"
					>
						<span className="font-medium">{name}</span>
						<span
							aria-hidden="true"
							className="relative flex h-full items-center before:absolute before:inset-y-0 before:left-1/2 before:border-l before:border-muted-foreground"
						>
							<span
								className="absolute h-2.5 rounded-xs"
								style={{
									background:
										gain < 0
											? "var(--muted-foreground)"
											: "var(--illustration-3)",
									left: `${50 + Math.min(0, gain * scale)}%`,
									width: `${Math.abs(gain) * scale}%`,
								}}
							/>
						</span>
						<span className="text-right">
							<Tex>{signed(gain)}</Tex>
						</span>
					</button>
				))}
			</fieldset>
		</FigureFrame>
	);
}
