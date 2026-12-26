import { FigureFrame } from "@/registry/figure-frame";
import type { TreeNode } from "@/registry/forest/model";
import { ForestSteps } from "@/registry/forest/parts";
import { useSession } from "@/registry/forest/session";
import { Branch, outcomes, Token } from "@/registry/tree/drawing";
import { curve } from "@/registry/tree/layout";
import { names, patients } from "@/registry/tree/model";
import { ink, pencil, rule } from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";
import { Legend } from "@/registry/visualization/legend";
import { MathLabel } from "@/registry/visualization/plot-label";
import { isNarrow } from "@/registry/visualization/scale";

const list = new Intl.ListFormat("en");

export function Sample({ root }: { root: TreeNode }) {
	const {
		state: { tree, draws },
		update,
		restart,
	} = useSession();
	const sample = root.sample.slice(0, draws);
	const missed = patients.filter((p) => !sample.includes(p));
	const repeated = patients.filter(
		(p) => sample.indexOf(p) !== sample.lastIndexOf(p),
	);
	const done = draws === patients.length;
	const plural = repeated.length > 1;
	const twice = repeated.length
		? `Patient${plural ? "s" : ""} ${list.format(repeated.map((p) => `$${p.id}$`))} ${plural ? "appear" : "appears"} more than once. `
		: "";
	const caption = !missed.length
		? "All six patients were drawn once this time. This tree has no out-of-bag patients."
		: done
			? `${twice}Six draws gave us $${patients.length - missed.length}$ distinct patients. ${missed.length === 1 ? "One patient was" : `$${missed.length}$ patients were`} left out of training.`
			: "After each draw, the patient goes back into the pool. Even the patient you just picked can come up again.";
	return (
		<FigureFrame
			number={1}
			resetLabel="Reset forest example"
			title="Who gets picked twice?"
			reset={restart}
			caption={`The six patients from the decision tree example are back. ${caption}`}
			next={
				done
					? {
							label: `Grow tree $${tree + 1}$`,
							click: () => update({ trace: false, split: "" }),
						}
					: undefined
			}
		>
			<Legend items={outcomes} />
			<Canvas>
				{(w) => {
					const x = (i: number) => ((i + 0.5) * w) / patients.length;
					const r = isNarrow(w) ? 15 : 18;
					return (
						<Drawing
							width={w}
							height={249}
							label={`Sample for tree ${tree + 1}. Draws so far in order, ${names(sample)}.`}
						>
							<Label x={0} y={18} anchor="start" color={pencil}>
								Training patients
							</Label>
							<MathLabel x={w} y={18} size={13} anchor="end">
								{`$${patients.length}$ patients`}
							</MathLabel>
							{patients.map((p, i) => {
								const picked = sample[i];
								return (
									<g key={p.id}>
										{picked && (
											<Branch
												lit={i === draws - 1}
												d={curve({
													from: [x(picked.id - 1), 56 + r],
													to: [x(i), 183 - r],
												})}
											/>
										)}
										<Token patient={p} at={[x(i), 56]} r={r} />
										{picked ? (
											<Token patient={picked} at={[x(i), 183]} r={r} />
										) : (
											<rect
												x={x(i) - r}
												y={183 - r}
												width={2 * r}
												height={2 * r}
												rx={6}
												fill="none"
												stroke={rule}
												strokeDasharray="3 3"
											/>
										)}
									</g>
								);
							})}
							<MathLabel x={0} y={227} anchor="start" weight={600} color={ink}>
								{`Sample for tree $\\mathbf{${tree + 1}}$`}
							</MathLabel>
							<MathLabel x={w} y={227} size={13} anchor="end">
								{`$${draws}$ of $${patients.length}$ draws`}
							</MathLabel>
						</Drawing>
					);
				}}
			</Canvas>
			<div className="flex items-center justify-between gap-2 border-t pt-3 text-xs @xs:text-sm">
				{done ? "Out of bag" : "Still undrawn"}
				<div className="flex gap-1 @xs:gap-2">
					{!missed.length && "None"}
					{missed.map((p) => (
						<span key={p.id} className="relative block w-6.5">
							<Drawing width={26} height={26} label={`Patient ${p.id}`}>
								<Token at={[13, 13]} patient={p} r={12.5} />
							</Drawing>
						</span>
					))}
				</div>
			</div>
			<ForestSteps
				value={draws}
				max={patients.length}
				onChange={(n) => update({ draws: n })}
				previous="Back one draw"
				next="Draw next"
				finish="Finish sample"
			/>
		</FigureFrame>
	);
}
