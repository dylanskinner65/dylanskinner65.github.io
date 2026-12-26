import {
	center,
	nodes,
	route,
	type TreeNode,
	treeNumbers,
} from "@/registry/forest/model";
import { Frame } from "@/registry/forest/parts";
import { useSession } from "@/registry/forest/session";
import { Branch, Token } from "@/registry/tree/drawing";
import { curve } from "@/registry/tree/layout";
import {
	features,
	names,
	newPatient,
	outcome,
	yes,
} from "@/registry/tree/model";
import { ink, pencil } from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";

function Leaf({
	node,
	width,
	lit,
}: {
	node: TreeNode;
	width: number;
	lit: boolean;
}) {
	const x = width * center(node),
		y = 89 + node.key.length * 92;
	const space = width / 2 ** node.key.length - 8;
	const cols = Math.min(node.sample.length, Math.floor(space / 20));
	const gap = Math.min(width < 500 ? 26 : 31, space / cols);
	const r = Math.min(width < 500 ? 11 : 14, gap / 2 - 1);
	const rows = Math.ceil(node.sample.length / cols);
	return (
		<g>
			{lit && (
				<rect
					x={x - (gap * cols) / 2 - 3}
					y={y - r - 5}
					width={gap * cols + 6}
					height={2 * r + 10 + (rows - 1) * gap}
					rx={6}
					stroke={ink}
					strokeWidth={1.6}
					fill="none"
				/>
			)}
			{node.sample.map((p, i) => {
				const row = Math.floor(i / cols);
				const column = i % cols;
				const length = Math.min(cols, node.sample.length - row * cols);
				return (
					<Token
						key={`${row}-${column}`}
						patient={p}
						at={[x + (column - (length - 1) / 2) * gap, y + row * gap]}
						r={r}
					/>
				);
			})}
		</g>
	);
}

export function Grow({ trees }: { trees: TreeNode[] }) {
	const {
		state: { tree, trace, split },
		restart,
		update,
	} = useSession();
	const root = trees[tree],
		all = nodes(root);
	const selected = all.find((n) => n.key === split && n.split) ?? root;
	const candidates = selected.split?.candidates ?? [];
	const { path, prediction } = route(root, newPatient);
	const lit = (node: TreeNode) => trace && path.includes(node);
	const caption =
		candidates.length < 2
			? "Only one feature can separate this group."
			: Math.abs(candidates[0].cost - candidates[1].cost) < 1e-10
				? "Both candidates tie. The first one drawn wins."
				: `${features[candidates[0].feature]} gives the lower weighted Gini.`;
	return (
		<Frame
			number={2}
			title="How does a tree grow?"
			reset={restart}
			next={{ label: "See all five votes", click: () => update({ votes: 5 }) }}
			caption={
				<>
					{caption} Each node draws up to two eligible features.{" "}
					{all.length > 3
						? "Select a question to see its candidates."
						: "Both leaves are pure."}
				</>
			}
		>
			<fieldset
				className="mx-auto flex max-w-76 items-center justify-center gap-1.5 mb-2"
				aria-label="Tree"
			>
				<span className="mr-1 text-muted-foreground text-xs @xs:text-sm">
					Tree
				</span>
				{treeNumbers.map((number, i) => (
					<button
						key={number}
						type="button"
						className="h-11 min-w-0 flex-1 px-0 rounded-md bg-muted hover:bg-accent cursor-pointer font-medium focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-accent aria-pressed:text-primary aria-pressed:ring-1 aria-pressed:ring-primary"
						aria-label={`Tree ${i + 1}`}
						aria-pressed={tree === i}
						onClick={() => update({ tree: i, split: "", draws: 6 })}
					>
						{i + 1}
					</button>
				))}
			</fieldset>
			<Canvas>
				{(w) => {
					const x = (t: TreeNode) => w * center(t),
						y = (t: TreeNode) => 89 + t.key.length * 92;
					const spacing = Math.min(41, w / 6.8);
					const bw = Math.min(w / 2 - 8, w < 500 ? 115 : 145);
					return (
						<>
							<Drawing
								width={w}
								height={all.length === 3 ? 211 : w < 500 ? 326 : 306}
								label={
									`Tree ${tree + 1}. Sample in order, ${names(root.sample)}. ` +
									all
										.map((n) =>
											n.split
												? `${features[n.split.candidates[0].feature]}? Yes, IDs ${names(n.split.children[0].sample)}. No, IDs ${names(n.split.children[1].sample)}.`
												: "",
										)
										.join(" ")
								}
							>
								{root.sample.map((p, i) => {
									const start = w / 2 + (i - 2.5) * spacing;
									return (
										<g key={start}>
											<Branch
												d={curve({
													from: [start, 23],
													to: [w / 2 + (i - 2.5) * 13, 71],
												})}
											/>
											<Token
												patient={p}
												at={[start, 22]}
												r={w < 500 ? 11 : 14}
											/>
										</g>
									);
								})}
								{all.map((n) =>
									n.split ? (
										n.split.children.map((child, i) => {
											const sign = i ? 1 : -1;
											return (
												<g key={child.key}>
													<Branch
														lit={lit(child)}
														d={curve({
															from: [x(n) + sign * 13, y(n) + 17],
															to: [
																x(child),
																y(child) - (child.split ? 18 : 14),
															],
														})}
													/>
													<Label
														x={(x(n) + x(child)) / 2 + sign * 31}
														y={(y(n) + y(child)) / 2 - 4}
														size={12}
														color={lit(child) ? ink : pencil}
														weight={lit(child) ? 700 : 500}
													>
														{yes(!i)}
													</Label>
												</g>
											);
										})
									) : (
										<Leaf key={n.key} node={n} width={w} lit={lit(n)} />
									),
								)}
							</Drawing>
							{all.map(
								(n) =>
									n.split && (
										<button
											type="button"
											key={n.key}
											aria-pressed={n === selected}
											className="absolute h-11 rounded-md focus-visible:outline-2 focus-visible:outline-ring cursor-pointer group"
											style={{ left: x(n) - bw / 2, top: y(n) - 22, width: bw }}
											onClick={() => update({ split: n.key })}
										>
											<span className="flex h-9 items-center justify-center rounded-lg border border-muted-foreground bg-card text-sm font-semibold group-hover:bg-muted group-aria-pressed:bg-accent group-aria-pressed:border-primary group-aria-pressed:text-primary @lg:text-base">
												{features[n.split.candidates[0].feature]}?
											</span>
										</button>
									),
							)}
						</>
					);
				}}
			</Canvas>
			{trace && (
				<div className="mb-3">
					<strong>Patient 7</strong> ·{" "}
					{path.map((n) => {
						const f = n.split?.candidates[0].feature;
						return f === undefined
							? null
							: `${features[f]}? ${yes(newPatient.values[f])} → `;
					})}
					<strong>{outcome(prediction)}</strong>
				</div>
			)}
			<div className="flex justify-between text-xs @xs:text-sm">
				<strong>{selected.key ? "Next split" : "Root split"}</strong>
				<span className="text-muted-foreground">Weighted Gini</span>
			</div>
			<div className="mt-2 flex gap-2">
				{candidates.map(({ feature, cost }, i) => (
					<div
						key={feature}
						className={`flex flex-1 flex-wrap items-center justify-between gap-x-1 border rounded-md p-2 text-xs @sm:text-sm @sm:p-3 ${i ? "" : "bg-accent text-primary border-primary"}`}
					>
						<span>
							{features[feature]}
							{!i && <span className="sr-only"> (chosen)</span>}
						</span>
						<span className="font-mono">{cost.toFixed(3)}</span>
					</div>
				))}
			</div>
		</Frame>
	);
}
