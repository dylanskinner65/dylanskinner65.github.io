import { FigureLinks } from "@/registry/figure-links";
import { Compare } from "@/registry/selection/compare";
import { Explore } from "@/registry/selection/explore";
import { Lasso } from "@/registry/selection/lasso";
import { Steps } from "@/registry/selection/steps";
import { blue, green, orange, purple } from "@/registry/visualization/colors";

const sketches = [
	<g key="x" stroke={blue}>
		<path d="M9 9L78 44" strokeWidth={2.3} />
		{[
			[12, 18],
			[19, 6],
			[25, 26],
			[33, 16],
			[37, 31],
			[48, 24],
			[51, 34],
			[59, 29],
			[65, 42],
			[74, 36],
		].map(([x, y]) => (
			<circle key={x} fill={blue} r={1.9} cx={x} cy={y} />
		))}
	</g>,
	<g key="s" stroke={green}>
		<path d="M45 4V49" strokeDasharray="2 4" opacity=".65" />
		{[
			[21, 9],
			[64, 21],
			[42, 33],
			[29, 45],
		].map(([x, y]) => (
			<g key={x} transform={`translate(${x} ${y})`}>
				<path d="M-13 -3v6M-13 0H13M13 -3v6" />
				<circle r="2.7" fill={green} />
			</g>
		))}
	</g>,
	<g key="l" stroke={purple} strokeWidth="2">
		<path d="M7 27H80" strokeDasharray="3 4" opacity=".5" />
		<path d="M7 6Q26 6 43 27H80M7 17L20 27M7 36L19 37L41 27M7 45C66 45 58 45 75 27" />
	</g>,
	<g key="c" stroke={orange}>
		<path d="M8 47L79 5" strokeDasharray="4 4" />
		{[
			[16, 31],
			[29, 40],
			[40, 16],
			[52, 29],
			[69, 19],
		].map(([x, y]) => (
			<g key={x}>
				<path d={`M${x} ${y}V${52 - x * 0.6}`} />
				<circle cx={x} cy={y} r="2.7" fill={orange} />
			</g>
		))}
	</g>,
];
const views = {
	index: () => (
		<FigureLinks
			sketches={sketches}
			labels={[
				["Explore MPG", "Explore"],
				["Stepwise"],
				["Lasso paths", "Lasso"],
				["Test predictions", "Compare"],
			]}
		/>
	),
	explore: Explore,
	stepwise: Steps,
	lasso: Lasso,
	compare: Compare,
};
export type SelectionView = keyof typeof views;
export default function Selection({ view }: { view: SelectionView }) {
	const Figure = views[view];
	return <Figure />;
}
