import { FigureFrame, jumpToFigure } from "@/registry/figure-frame";
import {
	center,
	nodes,
	route,
	type TreeNode,
	tally,
	treeNumbers,
} from "@/registry/forest/model";
import { ForestSteps } from "@/registry/forest/parts";
import { useSession } from "@/registry/forest/session";
import { Branch, Mark, outcomes, Token } from "@/registry/tree/drawing";
import { curve } from "@/registry/tree/layout";
import { newPatient, outcome } from "@/registry/tree/model";
import { blue, ink, pencil, rose, rule } from "@/registry/visualization/colors";
import { Readouts } from "@/registry/visualization/controls";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";
import { Legend } from "@/registry/visualization/legend";
import { MathLabel } from "@/registry/visualization/plot-label";
import { isNarrow } from "@/registry/visualization/scale";

function MiniTree({
	root,
	mid,
	step,
	active,
}: {
	root: TreeNode;
	mid: number;
	step: number;
	active: boolean;
}) {
	const { path, prediction } = route(root, newPatient);
	const lit = (t: TreeNode) => active && path.includes(t);
	const small = step < 100;
	const x = (t: TreeNode) => mid + (center(t) - 0.5) * Math.min(110, step);
	const y = (t: TreeNode) => 105 + t.key.length * (small ? 39 : 46);
	const bottom = small ? 226 : 243;
	const r = small ? 4.4 : 5.8;
	return (
		<g>
			{nodes(root).map((t) =>
				t.split?.children.map((child) => (
					<Branch
						key={child.key}
						lit={lit(child)}
						d={curve({ from: [x(t), y(t)], to: [x(child), y(child)] })}
					/>
				)),
			)}
			{nodes(root).map((t) =>
				t.split ? (
					<circle
						key={t.key}
						cx={x(t)}
						cy={y(t)}
						r={r}
						fill="var(--card)"
						stroke={lit(t) ? ink : pencil}
						strokeWidth={lit(t) ? 2 : 1}
					/>
				) : (
					<g key={t.key}>
						{lit(t) && (
							<path
								d={curve({ from: [x(t), y(t)], to: [mid, bottom] })}
								fill="none"
								stroke={prediction ? rose : blue}
								strokeWidth={1.5}
								strokeDasharray="3 4"
							/>
						)}
						<Mark
							x={x(t)}
							y={y(t)}
							r={lit(t) ? r + 1.5 : r}
							attack={t.prediction}
							fill={t.prediction ? rose : blue}
							opacity={lit(t) ? 1 : 0.45}
						/>
					</g>
				),
			)}
			{active ? (
				<Mark
					x={mid}
					y={bottom}
					r={small ? 12 : 14}
					attack={prediction}
					fill={prediction ? rose : blue}
				/>
			) : (
				<rect
					x={mid - 12}
					y={bottom - 12}
					height={24}
					width={24}
					rx={6}
					fill="var(--muted)"
					stroke={rule}
				/>
			)}
		</g>
	);
}

export function Vote({ trees }: { trees: TreeNode[] }) {
	const {
		state: { votes },
		restart,
		update,
	} = useSession();
	const results = trees.map((t) => route(t, newPatient).prediction);
	const { yes, no, result } = tally(results.slice(0, votes));
	const complete = votes === trees.length;
	const caption =
		complete && result !== null
			? `$${Math.max(yes, no)}$ of the five trees vote for “${outcome(result).toLowerCase()}” for patient $7$. Each tree gets one vote.`
			: `$${votes}$ of $${trees.length}$ votes counted. ${result === null ? "The vote is tied." : Math.max(yes, no) >= 3 ? "One class already has a majority." : "Three votes will decide the result."}`;
	return (
		<FigureFrame
			number={3}
			resetLabel="Reset forest example"
			title="How does a forest vote?"
			reset={restart}
			caption={`${caption} Select a tree to follow the prediction.`}
		>
			<Legend items={outcomes} />
			<Canvas>
				{(w) => {
					const step = w / trees.length,
						h = isNarrow(w) ? 285 : 304;
					return (
						<>
							<Drawing
								width={w}
								height={h}
								label={
									"Patient 7. " +
									results
										.slice(0, votes)
										.map((value, i) => `Tree ${i + 1} votes ${outcome(value)}.`)
										.join(" ")
								}
							>
								<Token at={[w / 2, 27]} r={16} patient={newPatient} />
								<Label x={w / 2 - 31} y={27} anchor="end" weight={600}>
									New patient
								</Label>
								<MathLabel x={w / 2 + 31} y={27} size={13} anchor="start">
									{`$${trees.length}$ trees`}
								</MathLabel>
								{trees.map((root, i) => {
									const mid = (i + 0.5) * step;
									return (
										<g key={treeNumbers[i]}>
											<Branch
												d={curve({ from: [w / 2, 47], to: [mid, 105] })}
											/>
											<MiniTree
												root={root}
												mid={mid}
												step={step}
												active={i < votes}
											/>
											<MathLabel
												x={mid}
												y={h - 26}
												size={isNarrow(w) ? 12 : 13}
											>
												{`Tree $${i + 1}$`}
											</MathLabel>
										</g>
									);
								})}
							</Drawing>
							<div className="absolute inset-x-0 top-22 bottom-1 grid grid-cols-5">
								{treeNumbers.map((number, i) => (
									<button
										key={number}
										type="button"
										className="cursor-pointer rounded-lg hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-ring"
										aria-label={`Explore tree ${i + 1}`}
										onClick={() => {
											update({ tree: i, split: "", trace: true, draws: 6 });
											jumpToFigure(2);
										}}
									/>
								))}
							</div>
						</>
					);
				}}
			</Canvas>
			<Readouts
				items={[
					["Heart attack", `${yes}`, rose],
					["No heart attack", `${no}`, blue],
				]}
			/>
			<div
				className="mt-2 mb-4 flex h-2 gap-1 overflow-hidden rounded-sm"
				aria-hidden="true"
			>
				{treeNumbers.map((number, i) => (
					<span
						key={number}
						className="flex-1"
						style={{
							background:
								i >= votes ? "var(--muted)" : results[i] ? rose : blue,
						}}
					/>
				))}
			</div>
			<ForestSteps
				value={votes}
				max={trees.length}
				onChange={(n) => update({ votes: n })}
				previous="Remove a vote"
				next={`Add vote $${votes + 1}$`}
				finish="Show all"
			/>
		</FigureFrame>
	);
}
