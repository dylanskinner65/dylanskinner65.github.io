import { FigureLinks } from "@/registry/figure-links";
import { Challenge, Coins, Compare, Factors } from "@/registry/mle/coins";
import { mark } from "@/registry/mle/drawing";
import { L } from "@/registry/mle/model";
import { Logs, Sample, Tangent } from "@/registry/mle/plots";
import {
	blue,
	green,
	orange,
	pencil,
	purple,
} from "@/registry/visualization/colors";
import { curvePath } from "@/registry/visualization/scale";

const sketches = [
	<g key="compare" stroke={blue}>
		<circle cx="26" cy="25" r="15" />
		<circle cx="26" cy="25" r="11" />
		<circle stroke={purple} cx="62" cy="25" r="15" />
		<circle stroke={purple} cx="62" cy="25" r="11" strokeDasharray="3 3" />
	</g>,
	<g key="curve">
		<path
			d="M6 44C36 44 36 9 52 9S71 44 82 44"
			stroke={blue}
			strokeWidth="2.6"
		/>
		{mark(44, 14, blue, 4.6)}
		{mark(74, 37, purple, 4.6)}
	</g>,
	<g key="slope">
		<path d="M6 44C36 44 36 12 52 12S71 44 82 44" stroke={blue} />
		<path d="M26 12H78" stroke={orange} strokeWidth="2.4" />
		{mark(52, 12, orange, 5)}
	</g>,
	<g key="logs">
		<path d="M9 44Q44 -26 79 44" stroke={blue} />
		<path d="M19 44Q44 -26 69 44" stroke={purple} />
		<path d="M44 8V46" stroke={green} strokeDasharray="3 3" />
		{mark(44, 9, green, 4.4)}
	</g>,
	<g key="sample">
		{[1, 2, 4].map((q, i) => (
			<path
				key={q}
				stroke={[pencil, purple, blue][i]}
				d={curvePath(
					0,
					1,
					(t) => 6 + 76 * t,
					(t) => 44 - 36 * (L(t, 3, 5) / L(0.6, 3, 5)) ** q,
					0,
					53,
				)}
			/>
		))}
	</g>,
];

const views = {
	index: () => (
		<FigureLinks
			sketches={sketches}
			labels={[
				["Two coins", "Coins"],
				["Likelihood", "Curve"],
				["Derivative", "Slope"],
				["Log-likelihood", "Logs"],
				["More data", "Data"],
			]}
		/>
	),
	compare: Compare,
	factors: Factors,
	curve: Coins,
	slope: Tangent,
	logs: Logs,
	sample: Sample,
	challenge: Challenge,
};
export type MleView = keyof typeof views;
export default function Mle({ view }: { view: MleView }) {
	const Figure = views[view];
	return <Figure />;
}
