import { FigureLinks } from "@/registry/figure-links";
import { Hessian, Stationary } from "@/registry/optimization/curvature";
import { Direction } from "@/registry/optimization/direction";
import { Minima } from "@/registry/optimization/minima";
import { Valley } from "@/registry/optimization/valley";
import {
	blue,
	ink,
	orange,
	paper,
	pencil,
} from "@/registry/visualization/colors";
import { linePath } from "@/registry/visualization/scale";

const lines = [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1];
/** One line of the small saddle, along x or y. */
const saddle = (at: number, along: "x" | "y") =>
	linePath(
		Array.from({ length: 31 }, (_, i) => {
			const t = i / 15 - 1;
			const [a, b] = along === "x" ? [t, at] : [at, t];
			return {
				x: 44 + 21 * a - 16 * b,
				y: 27 + 7 * (a + b) - 11 * (a * a - b * b),
			};
		}),
	);

const sketches = [
	<g key="minima">
		<path d="M6 7C14 61 27 52 35 28S55 13 61 24S74 36 82 5" strokeWidth="2.4" />
		<circle cx="21" cy="44" r="4.5" stroke="none" fill={blue} />
		<circle cx="71" cy="30" r="3.5" fill={paper} stroke={orange} />
	</g>,
	<g key="slope">
		{[1, 2, 3].map((i) => (
			<ellipse
				key={i}
				cx="40"
				cy="28"
				rx={i * 10}
				ry={i * 6.5}
				stroke={pencil}
				opacity={i === 2 ? 1 : 0.55}
			/>
		))}
		<path d="M60 28L27 10M32 20L27 10L39 9" stroke={blue} strokeWidth="2.8" />
		<circle cx="60" cy="28" r="3" fill={ink} />
	</g>,
	<g key="gradient">
		<path d="M6 9Q44 74 82 9" stroke={blue} strokeWidth="2.5" />
		<path d="M6 42Q44 -22 82 42" stroke={orange} strokeWidth="2.5" />
		<path d="M14 10H74M14 42H74" strokeDasharray="3 4" />
		<circle cx="44" cy="10" r="3.5" fill={ink} />
		<circle cx="44" cy="42" r="3.5" fill={ink} />
	</g>,
	<g key="hessian">
		{lines.map((at) =>
			(["x", "y"] as const).map((along) => (
				<path
					key={along}
					d={saddle(at, along)}
					stroke={at ? pencil : along === "x" ? blue : orange}
					opacity={at ? 0.6 : 1}
					strokeWidth={at ? 1.25 : 3}
				/>
			)),
		)}
		<circle cx="44" cy="27" r="3.2" fill={ink} />
	</g>,
	<g key="valley">
		{[0, 1, 2, 3, 4].map((i) => (
			<path
				key={i}
				d={`M${6 + 5 * i} 7Q44 ${90 - 10.5 * i} ${82 - 5 * i} 7`}
				stroke={i === 2 ? orange : blue}
				strokeWidth={i === 2 ? 2.6 : 1.5}
				opacity={i === 2 ? 1 : 0.65}
			/>
		))}
		<circle cx="63" cy="24" r="3" fill={blue} stroke={paper} />
	</g>,
];

const views = {
	index: () => (
		<FigureLinks
			sketches={sketches}
			labels={[
				["Minima"],
				["Direction", "Slope"],
				["Gradient"],
				["Hessian"],
				["Rosenbrock", "Valley"],
			]}
		/>
	),
	minima: Minima,
	direction: Direction,
	stationary: Stationary,
	hessian: Hessian,
	valley: Valley,
};
export type OptimizationView = keyof typeof views;
export default function Optimization({ view }: { view: OptimizationView }) {
	const Figure = views[view];
	return <Figure />;
}
