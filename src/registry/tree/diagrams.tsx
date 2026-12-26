import {
	Branch,
	Mark,
	outcomes,
	Question,
	Strand,
	Tally,
	Token,
} from "@/registry/tree/drawing";
import {
	type Box,
	bottom,
	curve,
	sortLayout,
	splitLayout,
	subtreeLayout,
	type TreeLayout,
	treeLayout,
} from "@/registry/tree/layout";
import {
	attacks,
	describeGroups,
	type Feature,
	features,
	names,
	noChestPain,
	outcome,
	type Patient,
	patients,
	yes,
} from "@/registry/tree/model";
import { blue, ink, pencil, rose } from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";
import { Legend } from "@/registry/visualization/legend";
import { MathLabel } from "@/registry/visualization/plot-label";

/** The Chest pain tree just after one patient has been added. */
export function AddPatient({ id }: { id: number }) {
	return (
		<>
			{id === 1 && (
				<div className="mb-3">
					<Legend items={outcomes} />
				</div>
			)}
			<Canvas max={340}>
				{(width) => {
					const layout = sortLayout(width, id, false, id);
					const { groups, trayX, trayY, node, exits, r } = layout;
					const patient = patients[id - 1];
					const lit = layout.single(patient);
					return (
						<Drawing
							width={width}
							height={layout.height}
							label={`Chest pain tree after patient ${id}. ${describeGroups(groups, "branch")}`}
						>
							{trayX.map((x, k) => (
								<Branch
									key={x}
									d={curve({ from: [exits[k], bottom(node)], to: [x, trayY] })}
								/>
							))}
							{lit.lines.map((line) => (
								<Branch key={line.from[1]} d={curve(line)} lit />
							))}
							<Question box={node} active>
								{features[0]}
							</Question>
							<Token patient={patient} at={[width / 2, layout.startY]} r={r} />
							{groups.map((group, k) => (
								<g key={trayX[k]}>
									<Label x={trayX[k]} y={trayY + 11} size={14} weight={600}>
										{yes(!k)}
									</Label>
									{!group.length && (
										<path
											d={`M${trayX[k] - 6} ${trayY + 38}h12`}
											stroke={pencil}
											strokeWidth={1.5}
											strokeLinecap="round"
										/>
									)}
									{group.map((p) => (
										<Token
											key={p.id}
											patient={p}
											at={layout.home(p)}
											r={r}
											state={p.id === id ? "new" : "full"}
										/>
									))}
									<Tally
										x={trayX[k]}
										y={trayY + 70}
										yes={attacks(group)}
										no={group.length - attacks(group)}
									/>
								</g>
							))}
						</Drawing>
					);
				}}
			</Canvas>
		</>
	);
}

function GroupLabel({
	x,
	y,
	answer,
	group,
}: {
	x: number;
	y: number;
	answer: boolean;
	group: readonly Patient[];
}) {
	return (
		<>
			<MathLabel x={x} y={y + 28} size={13} weight={600} color={ink}>
				{`${yes(answer)} · $\\mathbf{${group.length}}$`}
			</MathLabel>
			<Tally
				x={x}
				y={y + 49}
				yes={attacks(group)}
				no={group.length - attacks(group)}
			/>
		</>
	);
}

/** All six patients split by one feature. */
export function RootSplit({ feature }: { feature: Feature }) {
	return (
		<Canvas max={420}>
			{(width) => {
				const layout = splitLayout(width, patients, feature, 14);
				const { groups, groupX, tokens, r, end } = layout;
				return (
					<Drawing
						width={width}
						height={layout.height}
						label={`All six patients split by ${features[feature]}. ${describeGroups(groups, "branch")}`}
					>
						{tokens.map((t) => (
							<Strand key={t.id} path={t} attack={t.patient.attack} />
						))}
						<Question box={layout.node}>{features[feature]}</Question>
						{tokens.map((t) => (
							<g key={t.id}>
								<Token patient={t.patient} at={t.start} r={r} />
								<Token patient={t.patient} at={t.home} r={r} />
							</g>
						))}
						{groups.map((group, k) => (
							<GroupLabel
								key={groupX[k]}
								x={groupX[k]}
								y={end}
								answer={!k}
								group={group}
							/>
						))}
					</Drawing>
				);
			}}
		</Canvas>
	);
}

/** Chest pain first, then a candidate second question. */
export function SecondSplit({ feature }: { feature: Feature }) {
	return (
		<Canvas max={420}>
			{(width) => {
				const layout = subtreeLayout(width, feature);
				const { groups, groupX, tokens, r, root, second } = layout;
				return (
					<Drawing
						width={width}
						height={layout.height}
						label={`Chest pain first. Patient IDs ${names(layout.pain)} answer Yes and are already sorted. The other three split by ${features[feature]}. ${describeGroups(groups, "branch")}`}
					>
						{tokens.map((t) => (
							<Strand
								key={t.id}
								path={t}
								attack={t.patient.attack}
								opacity={t.patient.values[0] ? 0.32 : 0.75}
							/>
						))}
						<Question box={root}>{features[0]}</Question>
						<Question box={second} active>
							{features[feature]}
						</Question>
						<MathLabel
							x={second.x + 28}
							y={(bottom(root) + second.y) / 2 + 3}
							size={13}
							anchor="start"
							weight={600}
							color={ink}
						>
							{`No · $\\mathbf{${noChestPain.length}}$`}
						</MathLabel>
						{tokens.map((t) => {
							// Outlined patients were settled by the first question.
							const state = t.patient.values[0] ? "ghost" : "full";
							return (
								<g key={t.id}>
									<Token patient={t.patient} at={t.start} r={r} state={state} />
									<Token patient={t.patient} at={t.home} r={r} state={state} />
								</g>
							);
						})}
						<GroupLabel
							x={layout.leafX}
							y={layout.leafY}
							answer
							group={layout.pain}
						/>
						{groups.map((group, k) => (
							<GroupLabel
								key={groupX[k]}
								x={groupX[k]}
								y={layout.end}
								answer={!k}
								group={group}
							/>
						))}
					</Drawing>
				);
			}}
		</Canvas>
	);
}

export function Leaf({
	box: { x, y, w, h },
	attack,
	lit = false,
	small,
	children,
}: {
	box: Box;
	attack: boolean | null;
	lit?: boolean;
	small: boolean;
	children?: React.ReactNode;
}) {
	const text = attack === null ? "Need to split" : outcome(attack);
	const half = (text.length * (small ? 6.3 : 6.8)) / 2;
	return (
		<g>
			<rect
				x={x - w / 2}
				y={y}
				width={w}
				height={h}
				rx={9}
				fill={attack === null ? "none" : "var(--card)"}
				stroke={lit ? ink : pencil}
				strokeOpacity={lit ? 1 : 0.5}
				strokeWidth={lit ? 2 : 1}
				strokeDasharray={attack === null ? "5 4" : undefined}
			/>
			{attack !== null && (
				<Mark
					x={x - half - 3}
					y={y + 19}
					r={4.5}
					attack={attack}
					fill={attack ? rose : blue}
				/>
			)}
			<Label
				x={attack === null ? x : x + 6}
				y={y + 19}
				size={small ? 12 : 13}
				weight={600}
			>
				{text}
			</Label>
			{children}
		</g>
	);
}

/** Yes or No beside the end of each branch, on the outside of the tree. */
export function BranchLabels({
	layout,
	lit = [],
}: {
	layout: TreeLayout;
	lit?: number[];
}) {
	return layout.branches.map(({ to: [x, y] }, i) => (
		<Label
			key={x}
			x={x + (i % 2 ? 9 : -9)}
			y={y - 12}
			anchor={i % 2 ? "start" : "end"}
			weight={lit.includes(i) ? 700 : 500}
			color={lit.includes(i) ? undefined : pencil}
		>
			{yes(!(i % 2))}
		</Label>
	));
}

/** The tree after the first split, or the finished one. */
export function TreeShape({ full }: { full: boolean }) {
	const leaves = full
		? [
				{ attack: true, note: "$3$ patients" },
				{ attack: false, note: "$2$ patients" },
				{ attack: true, note: "$1$ patient" },
			]
		: [
				{ attack: true, note: "$3$ patients" },
				{ attack: null, note: "$3$ patients" },
			];
	return (
		<Canvas max={full ? 480 : 360}>
			{(width) => {
				const layout = treeLayout(width, full, false);
				return (
					<Drawing
						width={width}
						height={layout.height}
						label={
							full
								? "Final decision tree. Chest pain: yes predicts a heart attack. If no, Exercises: yes predicts no heart attack, no predicts a heart attack."
								: "Tree after the first split. Chest pain: yes predicts a heart attack, no still needs to be split."
						}
					>
						{layout.branches.map((line) => (
							<Branch key={line.to[0]} d={curve(line)} />
						))}
						<Question box={layout.root}>{features[0]}</Question>
						{layout.second && (
							<Question box={layout.second}>{features[3]}</Question>
						)}
						<BranchLabels layout={layout} />
						{leaves.map(({ attack, note }, i) => {
							const box = layout.leaves[i];
							return (
								<Leaf
									key={box.x}
									box={box}
									attack={attack}
									small={layout.small}
								>
									<MathLabel x={box.x} y={box.y + 45} size={13}>
										{note}
									</MathLabel>
								</Leaf>
							);
						})}
					</Drawing>
				);
			}}
		</Canvas>
	);
}
