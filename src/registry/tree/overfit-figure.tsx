import { useMemo, useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import { Mark } from "@/registry/tree/drawing";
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
import {
	blue,
	ink,
	paper,
	pencil,
	rose,
} from "@/registry/visualization/colors";
import { Options, Readouts, Slider } from "@/registry/visualization/controls";
import { Label } from "@/registry/visualization/drawing";
import { Legend } from "@/registry/visualization/legend";
import { Plot } from "@/registry/visualization/plot";
import { isNarrow } from "@/registry/visualization/scale";

const percent = (value: number) => `${Math.round(100 * value)}%`;
const tex = (percentage: string) => percentage.replace("%", "\\%");

/** The tree's regions, with the examples it gets wrong ringed. */
function Boundary({
	tree,
	rows,
	label,
}: {
	tree: Node;
	rows: Example[];
	label: string;
}) {
	return (
		<Plot
			x={{ domain: [0, 1], ticks: [], title: "Feature 1" }}
			y={{ domain: [0, 1], ticks: [] }}
			height={[258, 310]}
			margin={{ top: 12, right: 9, bottom: 30, left: 24 }}
			label={label}
		>
			{({ width, x, y }) => {
				const r = isNarrow(width) ? 3.9 : 5.1;
				return (
					<>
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
									stroke={paper}
									strokeWidth={1.2}
								/>
							</g>
						))}
						<g transform={`translate(11 ${y(0.5)}) rotate(-90)`}>
							<Label x={0} y={0} color={pencil}>
								Feature 2
							</Label>
						</g>
					</>
				);
			}}
		</Plot>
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
	const hint =
		depth < 3
			? "Increase depth to let the tree split each region again."
			: leaf > 8
				? "With leaves this large, the tree misses part of the pattern, so test accuracy falls too."
				: leaf > 4
					? "Larger leaves keep the tree from isolating individual points."
					: depth > 5
						? "Compare the training and test scores. Does every extra split help on unseen points?"
						: "Try depth $8$, then raise the minimum leaf size.";
	return (
		<FigureFrame
			number={3}
			title="When does a tree overfit?"
			resetLabel="Reset overfitting example"
			reset={() => {
				setDepth(4);
				setLeaf(1);
				setUnseen(false);
			}}
			caption={`Rings mark errors on synthetic data. The scores show accuracy on training and unseen test points. ${hint}`}
		>
			<Options
				label="Examples shown"
				names={["Training", "Test"]}
				active={unseen ? 1 : 0}
				select={(i) => setUnseen(i === 1)}
			/>
			<Legend
				items={[
					[rose, "Class A", "dot"],
					[blue, "Class B", "square"],
					[ink, "Error", "ring"],
				]}
			/>
			<Boundary
				tree={tree}
				rows={rows}
				label={`${rows.length} synthetic ${unseen ? "test" : "training"} examples over the tree’s regions. Training accuracy ${train}, test accuracy ${test}.`}
			/>
			<Readouts
				items={[
					[`Train ($${training.length}$)`, tex(train), ink],
					[`Test ($${testing.length}$)`, tex(test), ink],
					["Leaves", `${regions(tree).length}`, ink],
				]}
			/>
			<div className="flex flex-col @2xl:flex-row @2xl:gap-6 @2xl:*:flex-1">
				<Slider
					label="Max depth"
					min={1}
					max={9}
					step={1}
					value={depth}
					format={String}
					onChange={setDepth}
				/>
				<Slider
					label="Min. per leaf"
					min={1}
					max={15}
					step={1}
					value={leaf}
					format={String}
					onChange={setLeaf}
				/>
			</div>
		</FigureFrame>
	);
}
