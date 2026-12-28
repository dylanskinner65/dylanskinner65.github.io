import { Convexity } from "@/registry/convex/convexity";
import { Objective, Region } from "@/registry/convex/geometry";
import { Matrix } from "@/registry/convex/matrix";
import { Capacity, Delivery, Network } from "@/registry/convex/routes";
import { Tie } from "@/registry/convex/tie";
import { FigureLinks } from "@/registry/figure-links";
import {
	green,
	orange,
	paper,
	pencil,
	primary,
	purple,
	rule,
} from "@/registry/visualization/colors";
import "@/registry/convex/article.css";

const sketches = [
	<g key="network" fill={paper} strokeWidth={1.8}>
		<path
			d="M8 27L32 10H56L80 27L56 44H32L8 27M32 10V44M32 10L56 44M32 10L80 27"
			stroke={pencil}
			fill="none"
		/>
		<path
			d="M8 27L32 10H56L80 27"
			fill="none"
			stroke={primary}
			strokeWidth={3}
		/>
		{[
			[8, 27],
			[32, 10],
			[56, 10],
			[32, 44],
			[56, 44],
			[80, 27],
		].map(([x, y], i) => (
			<circle
				key={`${x}-${y}`}
				cx={x}
				cy={y}
				r={5}
				stroke={[0, 1, 4].includes(i) ? green : orange}
			/>
		))}
	</g>,
	<g key="triangle" fill="none" strokeWidth={1.75} strokeLinejoin="round">
		<path d="M15 4V46H80" stroke={pencil} />
		<path d="M15 15V46H72Z" fill={green} fillOpacity={0.14} stroke={green} />
		<path d="M25 4L51 51" stroke={primary} strokeDasharray="3 3" />
		<circle cx="38" cy="27.5" r="3.5" fill={primary} />
	</g>,
	<g key="matrix">
		<path stroke={pencil} d="M26 5H17V48H26M62 5H71V48H62" />
		{[26, 38, 50, 62].map((x) => (
			<g key={x} stroke="none" fill={x === 50 ? primary : rule}>
				{[10, 21, 32, 43].map((y) => (
					<circle key={y} cx={x} cy={y} r={x === 50 ? 3.6 : 2.3} />
				))}
			</g>
		))}
	</g>,
	<g key="capacity">
		<path stroke={pencil} d="M13 4V45H80" />
		<path stroke={green} d="M18 14L37 36H75" />
		<path stroke={purple} d="M18 14L37 25L56 14L75 4" strokeDasharray="4 3" />
		{[
			[18, 14],
			[37, 36],
			[56, 36],
			[75, 36],
		].map(([x, y]) => (
			<circle key={x} cx={x} cy={y} r={3.5} stroke="none" fill={green} />
		))}
	</g>,
];
const views = {
	index: () => (
		<FigureLinks
			sketches={sketches}
			labels={[
				["Deliveries"],
				["Geometry"],
				["The matrix", "Matrix"],
				["Capacity"],
			]}
			targets={[1, 2, 5, 8]}
		/>
	),
	deliver: Delivery,
	region: Region,
	minimum: Objective,
	convexity: Convexity,
	matrix: Matrix,
	flow: Network,
	tie: Tie,
	capacity: Capacity,
};
export type ConvexView = keyof typeof views;
export default function Convex({ view }: { view: ConvexView }) {
	const Figure = views[view];
	return view === "index" ? (
		<Figure />
	) : (
		<div className="linear-program">
			<Figure />
		</div>
	);
}
