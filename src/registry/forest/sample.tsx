import type { TreeNode } from "@/registry/forest/model";
import { Frame, Steps } from "@/registry/forest/parts";
import { useSession } from "@/registry/forest/session";
import { Branch, Key, Token } from "@/registry/tree/drawing";
import { curve } from "@/registry/tree/layout";
import { names, patients } from "@/registry/tree/model";
import { pencil, rule } from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";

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
	const caption = !missed.length ? (
		"All six patients were drawn once this time. This tree has no out-of-bag patients."
	) : done ? (
		<>
			{repeated.length > 0 && (
				<>
					Patient{repeated.length === 1 ? "" : "s"}{" "}
					{new Intl.ListFormat("en").format(repeated.map((p) => String(p.id)))}{" "}
					{repeated.length === 1 ? "appears" : "appear"} more than once.{" "}
				</>
			)}
			Six draws gave us {patients.length - missed.length} distinct patients.{" "}
			{missed.length === 1
				? "One patient was"
				: `${missed.length} patients were`}{" "}
			left out of training.
		</>
	) : (
		"After each draw, the patient goes back into the pool. Even the patient you just picked can come up again."
	);
	return (
		<Frame
			number={1}
			title="Who gets picked twice?"
			reset={restart}
			caption={
				<>The six patients from the decision tree example are back. {caption}</>
			}
			next={
				done
					? {
							label: `Grow tree ${tree + 1}`,
							click: () => update({ trace: false, split: "" }),
						}
					: undefined
			}
		>
			<Key />
			<Canvas>
				{(w) => {
					const x = (i: number) => ((i + 0.5) * w) / patients.length;
					const r = w < 500 ? 15 : 18;
					return (
						<Drawing
							width={w}
							height={249}
							label={`Sample for tree ${tree + 1}. Draws so far in order, ${names(sample)}.`}
						>
							<Label x={0} y={18} anchor="start" color={pencil}>
								Training patients
							</Label>
							<Label x={w} y={18} anchor="end" color={pencil} mono size={12}>
								6 patients
							</Label>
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
							<Label x={0} y={227} anchor="start" weight={600} size={14}>
								Sample for tree {tree + 1}
							</Label>
							<Label x={w} y={227} anchor="end" color={pencil} mono size={12}>
								{draws} of 6 draws
							</Label>
						</Drawing>
					);
				}}
			</Canvas>
			<div className="flex items-center justify-between gap-2 border-t pt-3 text-xs @xs:text-sm">
				{done ? "Out of bag" : "Still undrawn"}
				<div className="flex gap-1 @xs:gap-2">
					{!missed.length && "None"}
					{missed.map((p) => (
						<svg
							key={p.id}
							width={26}
							height={26}
							role="img"
							aria-label={`Patient ${p.id}`}
						>
							<Token at={[13, 13]} patient={p} r={12.5} />
						</svg>
					))}
				</div>
			</div>
			<Steps
				count={draws}
				total={6}
				update={(n) => update({ draws: n })}
				verb="Draw next"
				finish="Finish sample"
			/>
		</Frame>
	);
}
