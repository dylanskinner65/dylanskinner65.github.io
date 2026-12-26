import { useMemo, useState } from "react";
import { Key, Mark } from "@/registry/tree/drawing";
import { Caption, Heading, Toggle } from "@/registry/tree/figure-parts";
import {
	accuracy,
	type Example,
	grow,
	type Node,
	predict,
	regions,
	testing,
	training,
} from "@/registry/tree/model";
import { blue, ink, pencil, rose } from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";

const percent = (value: number) => `${Math.round(100 * value)}%`;

function Boundary({
	width,
	tree,
	rows,
	label,
}: {
	width: number;
	tree: Node;
	rows: Example[];
	label: string;
}) {
	const small = width < 500;
	const height = small ? 258 : 310;
	const x = (v: number) => 32 + (width - 41) * v;
	const y = (v: number) => height - 30 - (height - 42) * v;
	const r = small ? 3.9 : 5.1;
	return (
		<Drawing width={width} height={height} label={label}>
			{regions(tree).map(({ left, right, bottom, top, a }) => (
				<rect
					key={`${left}-${bottom}`}
					x={x(left)}
					y={y(top)}
					width={x(right) - x(left)}
					height={y(bottom) - y(top)}
					fill={a ? rose : blue}
					fillOpacity={0.14}
					stroke={pencil}
					strokeOpacity={0.77}
					strokeWidth={1.1}
				/>
			))}
			{rows.map((row) => (
				<g key={`${row.x}-${row.y}`}>
					{predict(tree, row) !== row.a && (
						<circle
							cx={x(row.x)}
							cy={y(row.y)}
							r={r + 2.6}
							fill="none"
							stroke={ink}
							strokeWidth={1.25}
						/>
					)}
					<Mark
						x={x(row.x)}
						y={y(row.y)}
						r={r}
						attack={row.a}
						fill={row.a ? rose : blue}
						stroke="var(--background)"
						strokeWidth={1.2}
					/>
				</g>
			))}
			<Label x={x(0.5)} y={height - 10} size={12} color={pencil}>
				Feature 1
			</Label>
			<g transform={`translate(11 ${y(0.5)}) rotate(-90)`}>
				<Label x={0} y={0} size={12} color={pencil}>
					Feature 2
				</Label>
			</g>
		</Drawing>
	);
}

function Range({
	label,
	max,
	value,
	change,
}: {
	label: string;
	max: number;
	value: number;
	change: (value: number) => void;
}) {
	return (
		<label className="flex min-h-11 flex-1 items-center gap-3 text-sm font-medium">
			<span className="w-24 shrink-0">{label}</span>
			<input
				type="range"
				min={1}
				max={max}
				value={value}
				onChange={(e) => change(e.target.valueAsNumber)}
				className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
			/>
			<span className="w-[2ch] text-right font-mono text-primary">{value}</span>
		</label>
	);
}

export function OverfitFigure() {
	const [depth, setDepth] = useState(4);
	const [leaf, setLeaf] = useState(1);
	const [unseen, setUnseen] = useState(false);
	const tree = useMemo(() => grow(training, depth, leaf), [depth, leaf]);
	const train = percent(accuracy(tree, training));
	const test = percent(accuracy(tree, testing));
	const rows = unseen ? testing : training;
	return (
		<>
			<Heading
				number={3}
				reset={() => {
					setDepth(4);
					setLeaf(1);
					setUnseen(false);
				}}
			>
				<Key labels={["Class A", "Class B"]}>
					<span className="inline-flex items-center gap-1.5">
						<span
							aria-hidden="true"
							className="size-3.5 rounded-full border-[1.5px] border-foreground"
						/>
						Error
					</span>
				</Key>
				<Toggle
					label="Examples shown"
					options={["Training", "Test"]}
					value={unseen}
					change={setUnseen}
				/>
			</Heading>
			<Canvas>
				{(width) => (
					<Boundary
						width={width}
						tree={tree}
						rows={rows}
						label={`${rows.length} synthetic ${unseen ? "test" : "training"} examples over the tree's regions. Training accuracy ${train}, test accuracy ${test}.`}
					/>
				)}
			</Canvas>
			<dl className="mt-2 flex justify-between gap-2 border-b py-2 text-xs text-muted-foreground @lg:text-sm">
				{[
					["Train (90)", train],
					["Test (160)", test],
					["Leaves", regions(tree).length],
				].map(([name, value]) => (
					<div key={name} className="@xs:flex @xs:items-baseline @xs:gap-2">
						<dt>{name}</dt>
						<dd className="font-mono text-base text-foreground">{value}</dd>
					</div>
				))}
			</dl>
			<div className="mt-1 flex flex-col @2xl:flex-row @2xl:gap-6">
				<Range label="Max depth" max={9} value={depth} change={setDepth} />
				<Range label="Min. per leaf" max={15} value={leaf} change={setLeaf} />
			</div>
			<Caption number={3}>
				Rings mark errors on synthetic data. The scores show accuracy on
				training and unseen test points.{" "}
				{depth < 3
					? "Increase depth to let the tree split each region again."
					: leaf > 8
						? "With leaves this large, the tree misses part of the pattern, so test accuracy falls too."
						: leaf > 4
							? "Larger leaves keep the tree from isolating individual points."
							: depth > 5
								? "Compare the training and test scores. Does every extra split help on unseen points?"
								: "Try depth 8, then raise the minimum leaf size."}
			</Caption>
		</>
	);
}
