import { FaceComparison } from "@/registry/boosting/faces";
import { results } from "@/registry/boosting/model";
import { FigureLinks } from "@/registry/figure-links";
import {
	blue,
	green,
	paper,
	rose,
	rule,
} from "@/registry/visualization/colors";
import { LeafWeight, Newton, Taylor } from "@/registry/xgboost/curves";
import { Gain } from "@/registry/xgboost/gain";

const sketches = [
	<g key="steps">
		<path d="M5 5Q48 81 82 12" strokeWidth={2.2} />
		<path d="M15 21V46M35 41V46M46 44V48" opacity={0.65} />
		<circle cx={15} cy={21} r={3} fill="currentColor" />
		<circle cx={35} cy={41} r={3} fill={rose} stroke="none" />
		<circle cx={46} cy={44} r={3} fill={blue} stroke="none" />
	</g>,
	<g key="loss">
		<path d="M12 5Q23 45 80 45" strokeWidth={2.2} />
		<path
			d="M13 14Q50 60 79 31"
			strokeWidth={2.4}
			stroke={blue}
			strokeDasharray="5 4"
		/>
		<circle cx={36} cy={35} r={3} fill="currentColor" />
	</g>,
	<g key="leaves">
		<path d="M44 6v10H22v6 M44 16h22v6" />
		<path
			d="M6 24Q22 64 38 24 M50 24Q66 72 82 24"
			stroke={blue}
			strokeWidth={2.2}
		/>
		<circle cx={44} cy={6} r={3} fill="currentColor" />
		<circle cx={22} cy={44} r={3} fill="currentColor" />
		<circle cx={66} cy={48} r={3} fill="currentColor" />
	</g>,
	<g key="splits">
		<path d="M44 9v10 M44 29L21 41M44 29L67 41 M23 9L41 19M65 9L47 19" />
		<rect x={30} y={18} width={28} height={11} rx={3} fill={paper} />
		{[
			[23, 8],
			[44, 8],
			[15, 43],
			[26, 43],
		].map(([x, y]) => (
			<circle key={x} cx={x} cy={y} r={4} fill={rose} stroke="none" />
		))}
		{[
			[65, 8],
			[62, 43],
			[73, 43],
		].map(([x, y]) => (
			<rect
				key={x}
				x={x - 4}
				y={y - 4}
				width={8}
				height={8}
				rx={1}
				fill={blue}
				stroke="none"
			/>
		))}
	</g>,
	<g key="faces">
		{[blue, green, rose].map((color, j) =>
			[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
				<rect
					key={`${color}-${i * 10}`}
					x={5 + i * 9.9}
					y={9 + j * 13}
					width={7.6}
					height={8}
					rx={1}
					stroke="none"
					fill={i < [7, 6, 4][j] ? color : rule}
				/>
			)),
		)}
	</g>,
];
const [forest, boost] = results;
function Faces() {
	return (
		<FaceComparison
			models={[
				{ ...forest, color: blue },
				{ name: "XGBoost", correct: 61, seconds: 15.1, color: green },
				{ ...boost, color: rose },
			]}
			captions={{
				accuracy:
					"XGBoost recognized $18$ more faces than gradient boosting and $12$ fewer than the random forest. Switch to training time to compare the cost of fitting each model.",
				time: "On this split, training XGBoost took about $11$ times as long as training the random forest. The scikit-learn gradient boosting fit took about $42$ times as long as XGBoost.",
			}}
		/>
	);
}

const views = {
	index: () => (
		<FigureLinks
			sketches={sketches}
			labels={[
				["Newton step", "Steps"],
				["Taylor series", "Loss"],
				["Leaf weights", "Leaves"],
				["Split gain", "Splits"],
				["Olivetti faces", "Faces"],
			]}
		/>
	),
	newton: Newton,
	taylor: Taylor,
	leaf: LeafWeight,
	gain: Gain,
	faces: Faces,
};
export type XGBoostView = keyof typeof views;
export default function XGBoost({ view }: { view: XGBoostView }) {
	const Figure = views[view];
	return <Figure />;
}
