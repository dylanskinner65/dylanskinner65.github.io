import { ArrowDown, RotateCcw } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	builderDomain,
	estimate,
	fixed,
	freedmanDiaconis,
	histogram,
	type Kernel,
	kernels,
	nextPoint,
	type Point,
	sampleDomain,
	startingPoints,
} from "@/registry/kde/model";
import { Plot } from "@/registry/kde/plot";
import sample from "@/registry/kde/sample.json";

// Sorted output of the article's first Python block (NumPy seed 70).
const original = histogram(sample, 14);
const rule = freedmanDiaconis(sample);
const shapes: Record<Kernel, string> = {
	Gaussian: "M1 18 C10 18 9 2 16 2 S22 18 31 18",
	Uniform: "M1 18H6V4H26V18H31",
	Triangular: "M1 18L16 2L31 18",
	Epanechnikov: "M1 18Q16 -13 31 18",
};
const titles = [
	"How many bins?",
	"From points to a curve",
	"How much smoothing?",
];

function miniature(data: number[], h: number, scale = 44) {
	const curve = estimate(data, h, "Gaussian", [-5, 14], 126);
	const max = Math.max(...curve.map((p) => p.y));
	return curve
		.map(
			(p, i) =>
				`${(i ? "L" : "M") + (i + 3)} ${(50 - (scale * p.y) / max).toFixed(2)}`,
		)
		.join("");
}

function FigureLinks() {
	const previews = [
		<g key="bars" stroke="none" fill="currentColor" opacity=".73">
			{original.map((bin, i) => (
				<rect
					key={bin.left}
					x={4 + i * 9}
					y={50 - bin.count / 6}
					width={7.45}
					height={bin.count / 6}
				/>
			))}
		</g>,
		<g key="points">
			{startingPoints.map((x) => (
				<g key={x}>
					<path
						d={miniature([x], 0.85, 20)}
						strokeWidth="1.3"
						opacity=".55"
						strokeDasharray="3 2"
					/>
					<circle
						cx={3 + ((x + 5) * 126) / 19}
						cy={53}
						r="2.5"
						stroke="none"
						fill="currentColor"
					/>
				</g>
			))}
			<path d={miniature(startingPoints, 0.85)} />
		</g>,
		<g key="bandwidth">
			<path
				d={miniature(sample, 1.4)}
				strokeWidth="1.5"
				opacity=".48"
				strokeDasharray="4 3"
			/>
			<path d={miniature(sample, 0.5)} />
		</g>,
	];
	return (
		<nav
			aria-label="Interactive figures"
			className="@container grid grid-cols-3 border-y py-2"
		>
			{["Histogram", "Build a KDE", "Bandwidth"].map((s, i) => (
				<a
					key={s}
					href={`#figure-${i + 1}`}
					className="flex flex-col items-center gap-2 rounded-md py-2.5 text-xs font-medium text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring @xs:text-sm"
				>
					<svg
						viewBox="0 0 132 60"
						aria-hidden="true"
						className="h-12 w-11/12 max-w-37 text-[var(--illustration-5)] @lg:h-16"
						fill="none"
						stroke="currentColor"
						strokeWidth={2.4}
						strokeLinecap="round"
					>
						<path d="M2 50H130" strokeWidth="1" opacity=".5" />
						{previews[i]}
					</svg>
					<span className="inline-flex items-center gap-1.5">
						{s}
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

function Heading({
	number,
	reset,
	children,
}: {
	number: number;
	reset: () => void;
	children: ReactNode;
}) {
	return (
		<>
			<div className="flex items-center justify-between gap-1 pt-3 @lg:pt-4">
				<h2
					id={`figure-${number}-heading`}
					className="font-serif text-xl leading-tight italic tracking-tight @xs:text-2xl @lg:text-3xl"
				>
					{titles[number - 1]}
				</h2>
				<Button
					type="button"
					variant="muted"
					size="xs"
					className="h-11"
					onClick={reset}
				>
					<RotateCcw aria-hidden="true" />
					Reset
				</Button>
			</div>
			<div className="flex min-h-11 flex-wrap items-center justify-between gap-x-1 text-xs text-muted-foreground @lg:text-sm">
				{children}
			</div>
		</>
	);
}

function Caption({
	number,
	description,
	children,
}: {
	number: number;
	description: string;
	children: ReactNode;
}) {
	return (
		<figcaption className="mt-4 space-y-1.5 border-t pt-3 text-xs @lg:text-sm leading-relaxed text-muted-foreground">
			<div
				className="max-w-[76ch] min-h-[4lh] @xs:min-h-[3lh] @lg:min-h-[2lh] text-pretty text-sm"
				aria-live={number === 1 ? "off" : "polite"}
				aria-atomic="true"
			>
				<strong className="font-semibold text-foreground">
					Figure {number}.
				</strong>{" "}
				{description}
			</div>
			{children}
		</figcaption>
	);
}

function Range({
	bins = false,
	value,
	change,
}: {
	bins?: boolean;
	value: number;
	change: (v: number) => void;
}) {
	return (
		<label className="flex min-h-14 items-center gap-3 text-sm font-medium @lg:gap-4">
			<span>
				{bins ? (
					"Bins"
				) : (
					<>
						Bandwidth <i>h</i>
					</>
				)}
			</span>
			<input
				aria-label={bins ? "Number of bins" : "Bandwidth"}
				type="range"
				min={bins ? 4 : 0.1}
				max={bins ? 65 : 3}
				step={bins ? 1 : 0.05}
				value={value}
				className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
				onChange={(e) => change(e.target.valueAsNumber)}
			/>
			<span className="min-w-[4ch] text-right font-mono text-primary">
				{bins ? value : fixed(value)}
			</span>
		</label>
	);
}

function Key({ children }: { children: ReactNode }) {
	return (
		<span className="inline-flex items-center gap-1.5">
			<span
				aria-hidden="true"
				className="h-[3px] w-4 rounded-full bg-[var(--illustration-5)] @lg:w-5"
			/>
			{children}
		</span>
	);
}

function Histogram() {
	const [n, setN] = useState(14);
	const [selected, select] = useState<number | null>(null);
	const bins = useMemo(() => histogram(sample, n), [n]);
	function change(v: number) {
		select(null);
		setN(v);
	}
	const bar =
		selected === null
			? bins.reduce((a, b) => (a.count >= b.count ? a : b))
			: bins[selected];
	const description =
		`${selected === null ? "The tallest bar" : "This bar"} contains ${bar.count} ${bar.count === 1 ? "observation" : "observations"} from ${fixed(bar.left)} to ${fixed(bar.right)}. ` +
		(n < 9
			? "Wide bins group more of the sample together."
			: n > 35
				? "Narrow bins expose small fluctuations in the sample."
				: `Each bin is ${fixed(bar.right - bar.left)} units wide.`);
	return (
		<>
			<Heading number={1} reset={() => change(14)}>
				<span className="inline-flex items-center gap-1.5">
					<span
						aria-hidden="true"
						className="h-3 w-3.5 rounded-xs bg-[var(--illustration-5)] opacity-70"
					/>
					Observations per bin
				</span>
				<span>1,200 observations</span>
			</Heading>
			<Plot view="histogram" bins={bins} selected={selected} select={select} />
			<Range bins value={n} change={change} />
			<div className="flex justify-between gap-1">
				{[6, rule.bins, 14, 48].map((v) => (
					<button
						key={v}
						type="button"
						aria-pressed={n === v}
						onClick={() => change(v)}
						className="min-h-11 border-b px-0.5 text-xs text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-b-2 aria-pressed:border-primary aria-pressed:font-semibold aria-pressed:text-foreground @lg:text-sm"
					>
						{v === rule.bins
							? `Rule of thumb · ${v}`
							: v === 14
								? "Original · 14"
								: `${v} bins`}
					</button>
				))}
			</div>
			<Caption number={1} description={description}>
				<p>
					Try the Freedman–Diaconis width of {fixed(rule.width)}. It gives{" "}
					{rule.bins} bins when rounded up. The original plot uses 14.
				</p>
			</Caption>
		</>
	);
}

function Builder() {
	const [points, setPoints] = useState(startingPoints);
	const [h, setH] = useState(0.85);
	const curve = estimate(points, h, "Gaussian", builderDomain, 480);
	function move(i: number, x: number) {
		setPoints((previous) => previous.map((p, j) => (i === j ? x : p)));
	}
	return (
		<>
			<Heading
				number={2}
				reset={() => {
					setH(0.85);
					setPoints(startingPoints);
				}}
			>
				<Key>Density estimate</Key>
				<span className="inline-flex items-center gap-1.5">
					<span
						aria-hidden="true"
						className="w-4 border-t border-dashed border-current"
					/>
					Individual kernels
				</span>
			</Heading>
			<Plot
				view="build"
				bandwidth={h}
				points={points}
				move={move}
				curve={curve}
			/>
			<Range value={h} change={setH} />
			<div className="flex flex-wrap gap-1.5 @lg:gap-2 [&>button]:h-11 [&>button]:px-1.5 [&>button]:text-xs @xs:[&>button]:px-3 @lg:[&>button]:text-sm">
				<Button
					type="button"
					disabled={points.length >= 12}
					onClick={() => setPoints([...points, nextPoint(points)])}
				>
					Add point
				</Button>
				<Button
					type="button"
					variant="outline"
					disabled={points.length === 1}
					onClick={() => setPoints(points.slice(0, -1))}
				>
					Remove point
				</Button>
				<Button
					type="button"
					variant="outline"
					disabled={points.length === 1}
					onClick={() => setPoints([3])}
				>
					Start with one
				</Button>
			</div>
			<Caption
				number={2}
				description={
					points.length === 1
						? "One observation gives one bell curve. Add a second point to see how the estimate changes."
						: `Each dashed curve contributes 1/${points.length} of the total area. The purple curve is the sum of their heights.`
				}
			>
				<p>
					Move two dots together by dragging or using the arrow keys. Hold Shift
					for finer steps.
				</p>
			</Caption>
		</>
	);
}

function describe(curve: Point[], kind: Kernel, h: number) {
	if (kind === "Uniform")
		return "Each step marks a point entering or leaving the window. All points inside have equal weight.";
	if (h <= 0.25)
		return "With such a narrow bandwidth, even small groups of nearby observations can make their own peaks.";
	if (kind === "Gaussian") {
		const peaks = curve.filter(
			(p, i) =>
				i > 0 &&
				i < curve.length - 1 &&
				p.y > curve[i - 1].y &&
				p.y >= curve[i + 1].y,
		).length;
		if (peaks === 3)
			return "Three peaks emerge from the same 1,200 observations. Increase the bandwidth to see which pair merges first.";
		if (peaks === 2)
			return "Two peaks remain distinct. Try a smaller bandwidth to see where the third one appears.";
		if (peaks === 1)
			return "The estimate now has one broad peak. Reducing the bandwidth brings back finer detail.";
	}
	return "The curve combines 1,200 observations. Try a different bandwidth to see how the peaks change.";
}

function Bandwidth() {
	const [kind, setKind] = useState<Kernel>("Gaussian");
	const [h, setH] = useState(0.5);
	const [overlay, setOverlay] = useState(true);
	const curve = useMemo(
		() => estimate(sample, h, kind, sampleDomain),
		[kind, h],
	);
	return (
		<>
			<Heading
				number={3}
				reset={() => {
					setKind("Gaussian");
					setH(0.5);
					setOverlay(true);
				}}
			>
				<Key>{kind} KDE</Key>
				<label className="flex min-h-11 cursor-pointer items-center gap-2">
					<input
						type="checkbox"
						className="size-4 accent-primary"
						checked={overlay}
						onChange={(e) => setOverlay(e.target.checked)}
					/>
					Histogram
				</label>
			</Heading>
			<Plot
				label={`${kind} density estimate for 1,200 observations at bandwidth ${h}${overlay ? " over a 14-bin histogram" : ""}.`}
				view="bandwidth"
				curve={curve}
				bins={overlay ? original : []}
			/>
			<Range value={h} change={setH} />
			<fieldset
				className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 @xl:grid-cols-4"
				aria-label="Kernel"
			>
				{kernels.map((k) => (
					<button
						type="button"
						key={k}
						aria-pressed={k === kind}
						onClick={() => setKind(k)}
						className="group flex min-h-11 items-center gap-1.5 rounded-md px-1.5 text-xs font-medium text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:text-foreground @xs:gap-2 @xs:px-2 @xs:text-sm @xl:justify-center"
					>
						<svg
							aria-hidden="true"
							viewBox="0 0 32 20"
							className="w-6 shrink-0 group-aria-pressed:text-[var(--illustration-5)] @2xl:w-8"
							stroke="currentColor"
							strokeLinejoin="round"
							strokeWidth="1.8"
							fill="none"
						>
							<path d={shapes[k]} />
						</svg>
						{k}
					</button>
				))}
			</fieldset>
			<Caption number={3} description={describe(curve, kind, h)}>
				<p>
					Compare the four bandwidths below. At wider settings, the tails can
					extend beyond the plot.
				</p>
				<fieldset aria-label="Bandwidth presets" className="flex gap-1.5 pt-1">
					{[0.1, 0.5, 1.5, 3].map((v) => (
						<button
							type="button"
							key={v}
							aria-pressed={h === v}
							onClick={() => setH(v)}
							className="min-h-11 max-w-21 flex-1 rounded-md border font-mono text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:text-foreground"
						>
							{v.toFixed(1)}
						</button>
					))}
				</fieldset>
			</Caption>
		</>
	);
}

const components = {
	index: FigureLinks,
	histogram: Histogram,
	build: Builder,
	bandwidth: Bandwidth,
};
export type KdeView = keyof typeof components;
export default function Kde({ view }: { view: KdeView }) {
	const Component = components[view];
	return <Component />;
}
