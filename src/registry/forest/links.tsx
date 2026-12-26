import { ArrowDown } from "lucide-react";
import { Mark } from "@/registry/tree/drawing";
import { blue, rose } from "@/registry/visualization/colors";

function point(x: number, y: number, n: number, r = 4) {
	return (
		<Mark
			key={`${x}-${y}`}
			x={x}
			y={y}
			attack={!!n}
			r={r}
			fill={n ? rose : blue}
			stroke="none"
		/>
	);
}
const sketches = [
	<g key="sample">
		<path
			opacity=".6"
			d="M29 12C29 30 14 23 14 41 M14 12C14 30 29 23 29 41 M29 12C29 30 44 23 44 41 M59 12V41 M74 12V41"
		/>
		{[1, 0, 1, 1, 0].map((n, i) => point(14 + i * 15, 12, n))}
		{[0, 1, 0, 1, 0].map((n, i) => point(14 + i * 15, 41, n))}
	</g>,
	<g key="grow" fill="var(--background)">
		<path d="M44 8L21 25 M44 8L67 25 M21 25L10 43 M21 25L32 43 M67 25L56 43 M67 25L78 43" />
		<circle cx={44} cy={8} r={4} />
		<circle cx={21} cy={25} r={4} />
		<circle cx={67} cy={25} r={4} />
		{[1, 0, 1, 1].map((n, i) => point([10, 32, 56, 78][i], 43, n))}
	</g>,
	<g key="vote">
		{[17, 44, 71].map((x) => (
			<g key={x} transform={`translate(${x} 0)`}>
				<path d="M-8 23L0 10L8 23M0 27V35" />
				<circle cx={0} cy={10} r={3.5} fill="var(--background)" />
				{point(-8, 23, 1, 2.8)}
				{point(8, 23, 0, 2.8)}
				{point(0, 42, Number(x !== 44), 5)}
			</g>
		))}
	</g>,
	<g key="oob">
		<rect
			x="6"
			y="19"
			width="76"
			height="15"
			rx="3"
			stroke={blue}
			fill={blue}
			fillOpacity=".09"
			strokeWidth="1"
		/>
		<path
			opacity=".5"
			d="M11 11h6m24 0h6m24 0h6M26 26h6m9 0h6M11 41h6m24 0h6m9 0h6"
		/>
		{point(29, 11, 1, 3.5)}
		{point(59, 11, 0, 3.5)}
		{point(14, 26, 1, 3.5)}
		{point(59, 26, 1, 3.5)}
		{point(74, 26, 0, 3.5)}
		{point(29, 41, 0, 3.5)}
		{point(74, 41, 1, 3.5)}
	</g>,
	<g key="digits">
		<path d="M8 7v38h72" opacity=".6" />
		<path
			d="M10 39l5-9 4 3 6-14 5 4 4-5 5 2 6-6 6 2 5-4 7 1 7-3 7 1"
			strokeWidth={2}
		/>
		{point(77, 11, 0, 3.6)}
	</g>,
];
export function Links() {
	return (
		<nav
			aria-label="Interactive figures"
			className="@container grid grid-cols-5 border-y py-2"
		>
			{["Sample", "Grow", "Vote", "Out of bag", "Digits"].map((label, i) => (
				<a
					key={label}
					href={`#figure-${i + 1}`}
					className="flex flex-col items-center gap-2 rounded-md py-2.5 text-xs font-medium text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring @lg:text-sm"
				>
					<svg
						aria-hidden="true"
						viewBox="0 0 88 53"
						className="h-10 w-11/12 max-w-25 text-foreground @lg:h-16"
						stroke="currentColor"
						strokeWidth={1.7}
						strokeLinecap="round"
						strokeLinejoin="round"
						fill="none"
					>
						{sketches[i]}
					</svg>
					<span className="inline-flex items-center gap-1">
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
