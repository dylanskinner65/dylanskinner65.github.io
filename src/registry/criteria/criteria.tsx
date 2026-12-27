import { Fit } from "@/registry/criteria/fit";
import { Housing } from "@/registry/criteria/housing";
import { Penalties } from "@/registry/criteria/penalties";
import { Sample, Scores } from "@/registry/criteria/sample";
import { FigureLinks } from "@/registry/figure-links";
import {
	blue,
	green,
	ink,
	orange,
	paper,
	pencil,
	purple,
} from "@/registry/visualization/colors";

const sketches = [
	<g key="fit" stroke={blue}>
		<path d="M13 30C50 66 74 -22 119 35" />
		{[
			[14, 27],
			[27, 47],
			[36, 31],
			[49, 40],
			[58, 22],
			[70, 10],
			[78, 23],
			[93, 5],
			[101, 18],
			[113, 19],
			[119, 43],
		].map(([x, y]) => (
			<circle key={x} cx={x} cy={y} r={2.5} fill={ink} stroke="none" />
		))}
	</g>,
	<g key="penalty">
		<rect
			x="37"
			y="17"
			width="52"
			height="25"
			fill={purple}
			opacity=".16"
			stroke="none"
		/>
		{[0, 1, 2, 3, 4, 5].map((i) => (
			<path
				key={i}
				stroke={purple}
				opacity=".4"
				strokeWidth={1.25}
				d={`M${37 + i * 7} 42l16 -25`}
			/>
		))}
		<path stroke={pencil} d="M12 30H120" strokeWidth={1.4} />
		<path stroke={blue} strokeDasharray="4 4" d="M37 11V49" />
		<path stroke={orange} d="M89 11V49" />
		<path d="M54 9V26" />
		<circle cx="54" cy="30" r="5.5" fill={paper} />
	</g>,
	<g key="ca" stroke="none">
		{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
			<g key={i}>
				{[0, 1, 2, 3, 4, 5, 6, 7, 8]
					.slice(0, 1 + Math.min(i, 8 - i) * 2)
					.map((j) => (
						<circle
							key={j}
							cx={12 + i * 13.5 + (j % 2 ? 2 : -2)}
							cy={12 + ((j * 11 + i * 7) % 16)}
							r={2.2}
							fill={pencil}
							opacity=".85"
						/>
					))}
			</g>
		))}
		<rect x="102" y="43" width="7" height="7" fill={green} />
		<circle cx="118" cy="37" r="5" stroke={blue} />
	</g>,
];

const views = {
	index: () => (
		<FigureLinks
			sketches={sketches}
			labels={[
				["Fit and complexity", "Fit & cost"],
				["AIC vs. BIC"],
				["California housing", "Housing"],
			]}
		/>
	),
	fit: Fit,
	penalties: Penalties,
	sample: Sample,
	scores: Scores,
	housing: Housing,
};
export type CriteriaView = keyof typeof views;
export default function Criteria({ view }: { view: CriteriaView }) {
	const Figure = views[view];
	return <Figure />;
}
