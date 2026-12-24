import { ArrowDown } from "lucide-react";
import { blue, rose } from "@/registry/tree/drawing";

const labels = [
	["Residuals", "Gaps"],
	["Adding trees", "Trees"],
	["Learning rate", "Rate"],
	["AdaBoost", "Weights"],
	["Olivetti faces", "Faces"],
];
const sketches = [
	<g key="gaps">
		<path d="M5 35H28V17H59V29H83" stroke={blue} strokeWidth={2.2} />
		{[
			[11, 24, 35],
			[21, 43, 35],
			[35, 27, 17],
			[44, 7, 17],
			[53, 19, 17],
			[66, 44, 29],
			[77, 16, 29],
		].map(([x, y, m]) => (
			<g key={x}>
				<path d={`M${x} ${y}V${m}`} stroke={rose} />
				<circle cx={x} cy={y} r={3} fill="currentColor" stroke="none" />
			</g>
		))}
	</g>,
	<g key="trees">
		<path d="M27 20h6m-3-3v6M55 20h6m-3-3v6" />
		{[16, 44, 72].map((x) => (
			<g key={x} transform={`translate(${x} 13)`}>
				<path d="M-9 19L0 0L9 19" />
				<circle r={4} fill={blue} stroke="none" />
				<circle cx={-9} cy={19} r={2} fill="currentColor" />
				<circle cx={9} cy={19} r={2} fill="currentColor" />
			</g>
		))}
	</g>,
	<g key="rate">
		<path d="M7 5v41h75" opacity={0.5} />
		<path d="M10 8Q21 42 79 42" strokeWidth={2.25} stroke={blue} />
		<path d="M10 8Q37 29 79 32" stroke={rose} strokeDasharray="4 4" />
		<circle cx={10} cy={8} r={2} fill="currentColor" />
	</g>,
	<g key="weights">
		<path d="M42 4V49" strokeDasharray="4 4" />
		{[
			[54, 10, 3],
			[75, 19, 4],
			[62, 30, 3],
			[26, 8, 5],
			[79, 41, 3],
		].map(([x, y, r]) => (
			<circle key={x} cx={x} cy={y} r={r} fill={rose} stroke="none" />
		))}
		{[
			[9, 17, 3],
			[21, 27, 3],
			[34, 38, 4],
			[12, 42, 3],
			[49, 42, 5],
		].map(([x, y, r]) => (
			<rect
				key={x}
				x={x - r}
				y={y - r}
				width={2 * r}
				height={2 * r}
				rx={1}
				fill={blue}
				stroke="none"
			/>
		))}
	</g>,
	<g key="faces">
		{Array.from({ length: 32 }, (_, i) => {
			const x = 7 + (i % 8) * 9.5,
				y = 7 + Math.floor(i / 8) * 11;
			return (
				<rect
					key={`${x}-${y}`}
					x={x}
					y={y}
					width={7.3}
					height={7.3}
					rx={1}
					stroke="none"
					fill={
						i % 16 >= (i < 16 ? 15 : 9) ? "var(--input)" : i < 16 ? blue : rose
					}
				/>
			);
		})}
	</g>,
];
export function Links() {
	return (
		<nav
			aria-label="Interactive figures"
			className="@container grid grid-cols-5 border-y py-2"
		>
			{labels.map(([full, short], i) => (
				<a
					key={full}
					href={`#figure-${i + 1}`}
					className="flex flex-col items-center gap-2 rounded-md py-2.5 text-xs font-medium text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring @2xl:text-sm"
				>
					<svg
						aria-hidden="true"
						viewBox="0 0 88 53"
						className="h-10 w-11/12 max-w-22 text-foreground @lg:h-14"
						stroke="currentColor"
						strokeWidth={1.7}
						strokeLinecap="round"
						strokeLinejoin="round"
						fill="none"
					>
						{sketches[i]}
					</svg>
					<span className="@xl:hidden">{short}</span>
					<span className="hidden @xl:inline-flex items-center gap-1">
						{full}
						<ArrowDown aria-hidden="true" className="size-3.5" />
					</span>
				</a>
			))}
		</nav>
	);
}
