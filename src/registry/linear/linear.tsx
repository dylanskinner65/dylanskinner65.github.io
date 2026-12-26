import { FigureLinks } from "@/registry/figure-links";
import { Fit } from "@/registry/linear/fit";
import { Geometry } from "@/registry/linear/geometry";
import { Paths } from "@/registry/linear/paths";
import { Residuals } from "@/registry/linear/residuals";
import { Solvers } from "@/registry/linear/solvers";
import { blue, green, purple } from "@/registry/visualization/colors";

/** Drawn on a 70 by 42 grid and scaled up to fill the link's 88 by 53. */
const sketch = {
	transform: "scale(1.257)",
	strokeWidth: 1.6,
};
const sketches = [
	<g key="fit" {...sketch} stroke={blue}>
		<path d="M5 36L65 5" />
		<path
			d="M10 21h.1M22 31h.1M29 16h.1M35 24h.1M50 6h.1M56 17h.1"
			strokeWidth={5}
		/>
	</g>,
	<g key="residuals" {...sketch} stroke={purple}>
		<path d="M6 37L64 5M12 34v-9h9v9zM37 20v15H22V20zM48 14V3H37v11z" />
		<path d="M12 25h.1M37 35h.1M48 3h.1" strokeWidth={4} />
	</g>,
	<g key="solvers" {...sketch} stroke={green}>
		<path d="M4 36L64 6M4 29L57 3" />
		<path d="M10 40L66 12" strokeDasharray="4 4" />
		<path d="M25 6H10v11M45 35h15V21" opacity={0.45} />
	</g>,
	<g key="geometry" {...sketch} stroke={purple}>
		<circle cx={20} cy={21} r={16} />
		<path d="M51 4L68 21L51 38L34 21Z" fill={purple} fillOpacity={0.1} />
		<path d="M32 10h.1M68 21h.1" strokeWidth={5} />
	</g>,
	<g key="paths" {...sketch} stroke={blue}>
		<path d="M5 5Q24 5 40 23H65M5 14Q15 14 23 23M5 38Q26 39 56 23M5 31L25 23" />
		<path d="M5 23H66" opacity={0.6} strokeDasharray="3 4" />
	</g>,
];

const views = {
	index: () => (
		<FigureLinks
			sketches={sketches}
			labels={[
				["Fit a line", "Fit"],
				["Residuals", "Errors"],
				["Two solvers", "Solvers"],
				["Geometry", "Geometry"],
				["Coefficients", "Weights"],
			]}
		/>
	),
	fit: Fit,
	residuals: Residuals,
	solvers: Solvers,
	geometry: Geometry,
	paths: Paths,
};
export type LinearView = keyof typeof views;
export default function Linear({ view }: { view: LinearView }) {
	const Figure = views[view];
	return <Figure />;
}
