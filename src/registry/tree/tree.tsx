import { ArrowDown } from "lucide-react";
import type { ReactNode } from "react";
import {
	AddPatient,
	RootSplit,
	SecondSplit,
	TreeShape,
} from "@/registry/tree/diagrams";
import { titles } from "@/registry/tree/figure-parts";
import { GiniFigure } from "@/registry/tree/gini-figure";
import { OverfitFigure } from "@/registry/tree/overfit-figure";
import { SortFigure } from "@/registry/tree/sort-figure";
import { TraceFigure } from "@/registry/tree/trace-figure";

const dot = (x: number, y: number, r = 3.6) => (
	<circle
		key={`${x}-${y}`}
		cx={x}
		cy={y}
		r={r}
		fill="currentColor"
		stroke="none"
	/>
);
const square = (x: number, y: number, r = 3.1) => (
	<rect
		key={`${x}-${y}`}
		x={x - r}
		y={y - r}
		width={2 * r}
		height={2 * r}
		rx="1"
		strokeWidth="1.6"
	/>
);
// [top position, bottom position, heart attack]
const sorted = [
	[36, 20, 1],
	[48, 31, 1],
	[60, 84, 1],
	[72, 96, 0],
	[84, 42, 1],
	[96, 108, 0],
];
const box = {
	rx: 4,
	fill: "currentColor",
	fillOpacity: 0.14,
	strokeWidth: 1.8,
};
const previews = [
	<g key="gini">
		{sorted.map(([a, b, attack]) => {
			const enter = 66 + (a - 66) * 0.45;
			const exit = 66 + (b - 66) * 0.33;
			return (
				<g key={a}>
					<path
						d={`M${a} 9C${a} 16 ${enter} 15 ${enter} 22M${exit} 34C${exit} 41 ${b} 40 ${b} 47`}
						strokeWidth="1.4"
						opacity=".5"
					/>
					{attack ? [dot(a, 5), dot(b, 52)] : [square(a, 5), square(b, 52)]}
				</g>
			);
		})}
		<rect x="45" y="22" width="42" height="12" {...box} />
	</g>,
	<g key="trace">
		<path
			d="M57 15C57 27 28 20 28 44M80 37C80 43 68 38 68 45"
			strokeWidth="1.5"
			opacity=".5"
		/>
		<path d="M75 15C75 22 90 18 90 25M100 37C100 43 112 38 112 44" />
		<rect x="50" y="3" width="32" height="12" {...box} />
		<rect x="74" y="25" width="32" height="12" {...box} />
		{[20, 28, 36].map((x) => dot(x, 50))}
		{[square(63, 51), square(73, 51), dot(112, 50, 4.6)]}
	</g>,
	<g key="overfit">
		<path
			d="M8 38H30V20H43V38H64V11H79V29H99V17H124V56H8Z"
			fill="currentColor"
			fillOpacity=".1"
			stroke="none"
		/>
		<path d="M8 38H30V20H43V38H64V11H79V29H99V17H124" />
		{[
			[17, 48],
			[36, 27],
			[52, 47],
			[71, 18],
			[74, 44],
			[92, 40],
			[110, 27],
			[114, 46],
		].map(([x, y]) => dot(x, y, 3))}
		{[
			[15, 24],
			[26, 10],
			[52, 25],
			[53, 9],
			[89, 19],
			[93, 6],
			[114, 8],
		].map(([x, y]) => square(x, y, 2.6))}
	</g>,
];

function FigureLinks() {
	return (
		<nav
			aria-label="Interactive figures"
			className="@container grid grid-cols-3 border-y py-2"
		>
			{["Gini index", titles[1], "Overfitting"].map((label, i) => (
				<a
					key={label}
					href={`#figure-${i + 1}`}
					className="flex flex-col items-center gap-2 rounded-md py-2.5 text-xs font-medium text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring @xs:text-sm"
				>
					<svg
						viewBox="0 0 132 60"
						aria-hidden="true"
						className="h-12 w-11/12 max-w-37 text-[var(--illustration-4)] @lg:h-16"
						fill="none"
						stroke="currentColor"
						strokeWidth={2.4}
						strokeLinecap="round"
						strokeLinejoin="round"
					>
						{previews[i]}
					</svg>
					<span className="inline-flex items-center gap-1.5">
						{label}
						<ArrowDown
							className="hidden size-3.5 @lg:block"
							aria-hidden="true"
						/>
					</span>
				</a>
			))}
		</nav>
	);
}

const views = {
	index: <FigureLinks />,
	"patient-1": <AddPatient id={1} />,
	"patient-2": <AddPatient id={2} />,
	"patient-3": <AddPatient id={3} />,
	sort: <SortFigure />,
	male: <RootSplit feature={1} />,
	smokes: <RootSplit feature={2} />,
	exercises: <RootSplit feature={3} />,
	gini: <GiniFigure />,
	"first-split": <TreeShape full={false} />,
	"second-male": <SecondSplit feature={1} />,
	"second-smokes": <SecondSplit feature={2} />,
	"second-exercises": <SecondSplit feature={3} />,
	final: <TreeShape full />,
	trace: <TraceFigure />,
	overfit: <OverfitFigure />,
} satisfies Record<string, ReactNode>;

export type TreeView = keyof typeof views;
export default function Tree({ view }: { view: TreeView }) {
	return views[view];
}
