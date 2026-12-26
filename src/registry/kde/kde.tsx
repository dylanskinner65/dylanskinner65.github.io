import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { FigureFrame } from "@/registry/figure-frame";
import { FigureLinks } from "@/registry/figure-links";
import {
	builderDomain,
	estimate,
	freedmanDiaconis,
	histogram,
	type Kernel,
	kernels,
	nextPoint,
	type Point,
	sampleDomain,
	startingPoints,
} from "@/registry/kde/model";
import { Bars, Density, KdePlot, Rug } from "@/registry/kde/plot";
import sample from "@/registry/kde/sample.json";
import { pencil, primary, purple } from "@/registry/visualization/colors";
import { Options, Slider } from "@/registry/visualization/controls";
import { fmt as fixed } from "@/registry/visualization/format";
import { DragPoints, Inspector } from "@/registry/visualization/interaction";
import { Legend } from "@/registry/visualization/legend";
import { MathText, math } from "@/registry/visualization/math-text";
import { PlotTooltip } from "@/registry/visualization/plot-label";
import { linePath } from "@/registry/visualization/scale";

const fmt = (v: number) => fixed(v, 2);
// Sorted output of the article's first Python block (NumPy seed 70).
const original = histogram(sample, 14);
const rule = freedmanDiaconis(sample);
const binPresets = [6, rule.bins, 14, 48];
const bandwidths = [0.1, 0.5, 1.5, 3];
const peakOf = (curve: Point[]) => Math.max(...curve.map((p) => p.y));
const observations = (n: number) =>
	`$${n}$ ${n === 1 ? "observation" : "observations"}`;
const shapes: Record<Kernel, string> = {
	Gaussian: "M1 18 C10 18 9 2 16 2 S22 18 31 18",
	Uniform: "M1 18H6V4H26V18H31",
	Triangular: "M1 18L16 2L31 18",
	Epanechnikov: "M1 18Q16 -13 31 18",
};

function miniature(data: number[], h: number, scale = 44) {
	const curve = estimate(data, h, "Gaussian", [-5, 14], 126);
	const max = peakOf(curve);
	return linePath(
		curve.map((p, i) => ({ x: i + 3, y: 50 - (scale * p.y) / max })),
	);
}

const sketches = [
	<g key="bars" color={purple}>
		<path d="M2 50H130" strokeWidth="1" opacity=".5" />
		<g stroke="none" fill="currentColor" opacity=".73">
			{original.map((bin, i) => (
				<rect
					key={bin.left}
					x={4 + i * 9}
					y={50 - bin.count / 6}
					width={7.45}
					height={bin.count / 6}
				/>
			))}
		</g>
	</g>,
	<g key="points" color={purple}>
		<path d="M2 50H130" strokeWidth="1" opacity=".5" />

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
	<g key="bandwidth" color={purple}>
		<path d="M2 50H130" strokeWidth="1" opacity=".5" />

		<path
			d={miniature(sample, 1.4)}
			strokeWidth="1.5"
			opacity=".48"
			strokeDasharray="4 3"
		/>
		<path d={miniature(sample, 0.5)} />
	</g>,
];

function Histogram() {
	const [n, setN] = useState(14);
	const [selected, select] = useState<number | null>(null);
	const bins = useMemo(() => histogram(sample, n), [n]);
	function change(v: number) {
		select(null);
		setN(v);
	}
	// Right-closed bins, as the post defines them.
	function pick(x: number) {
		const i = bins.findIndex((bin) => x <= bin.right);
		select(i < 0 || x < bins[0].left ? null : i);
	}
	const tallest = bins.reduce((a, b) => (a.count >= b.count ? a : b));
	const note =
		n < 9
			? "Wide bins group more of the sample together."
			: n > 35
				? "Narrow bins expose small fluctuations in the sample."
				: `Each bin is $${fmt(bins[0].right - bins[0].left)}$ units wide.`;
	return (
		<FigureFrame
			number={1}
			title="How many bins?"
			resetLabel="Reset histogram"
			reset={() => change(14)}
			caption={`The tallest bar contains ${observations(tallest.count)} from $${fmt(tallest.left)}$ to $${fmt(tallest.right)}$. ${note}`}
			details={
				<p className="mt-1.5 text-pretty">
					<MathText>{`Try the Freedman–Diaconis width of $${fmt(rule.width)}$. It gives $${rule.bins}$ bins when rounded up. The original plot uses $14$.`}</MathText>
				</p>
			}
		>
			<Legend
				renderLabel={math}
				items={[
					[purple, "Observations per bin", "square"],
					[pencil, "$1{,}200$ observations"],
				]}
			/>
			<KdePlot
				counts
				peak={tallest.count}
				label={`Histogram of 1,200 observations in ${n} bins. Use the inspect bin slider for counts.`}
				pick={(at) => pick(at.x)}
				hover={(at) => (at ? pick(at.x) : select(null))}
				overlay={(frame) => {
					const bin = selected === null ? undefined : bins[selected];
					return (
						<>
							<Inspector
								name="Inspect bin"
								count={n}
								index={selected}
								select={select}
								valueText={(i) =>
									`Bin ${i + 1} of ${n}, ${bins[i].count} observations from ${fmt(bins[i].left)} to ${fmt(bins[i].right)}`
								}
							/>
							{bin && (
								<PlotTooltip
									frame={frame}
									x={frame.x((bin.left + bin.right) / 2)}
									y={frame.y(bin.count)}
								>
									<MathText>{`${observations(bin.count)} from $${fmt(bin.left)}$ to $${fmt(bin.right)}$`}</MathText>
								</PlotTooltip>
							)}
						</>
					);
				}}
			>
				{(frame) => (
					<>
						<Bars frame={frame} bins={bins} of="count" selected={selected} />
						<Rug frame={frame} />
					</>
				)}
			</KdePlot>
			<Slider
				label="Bins"
				name="Number of bins"
				min={4}
				max={65}
				step={1}
				value={n}
				format={String}
				onChange={change}
			/>
			<Options
				wrap
				flush
				label="Bin presets"
				names={binPresets.map((v) =>
					v === rule.bins
						? `Rule of thumb · $${v}$`
						: v === 14
							? `Original · $${v}$`
							: `$${v}$ bins`,
				)}
				active={binPresets.indexOf(n)}
				select={(i) => change(binPresets[i])}
			/>
		</FigureFrame>
	);
}

function BandwidthSlider({
	value,
	onChange,
}: {
	value: number;
	onChange: (v: number) => void;
}) {
	return (
		<Slider
			label={
				<span>
					<MathText>Bandwidth $h$</MathText>
				</span>
			}
			name="Bandwidth"
			min={0.1}
			max={3}
			step={0.05}
			value={value}
			onChange={onChange}
		/>
	);
}

function Builder() {
	const [points, setPoints] = useState(startingPoints);
	const [h, setH] = useState(0.85);
	const curve = estimate(points, h, "Gaussian", builderDomain, 480);
	return (
		<FigureFrame
			number={2}
			title="From points to a curve"
			resetLabel="Reset points"
			reset={() => {
				setH(0.85);
				setPoints(startingPoints);
			}}
			caption={
				points.length === 1
					? "One observation gives one bell curve. Add a second point to see how the estimate changes."
					: `Each dashed curve contributes $1/${points.length}$ of the total area. The purple curve is the sum of their heights.`
			}
			details={
				<p className="mt-1.5 text-pretty">
					Move two dots together by dragging or using the arrow keys. Hold Shift
					for finer steps.
				</p>
			}
		>
			<Legend
				items={[
					[purple, "Density estimate"],
					[pencil, "Individual kernels", "dash"],
				]}
			/>
			<KdePlot
				build
				peak={peakOf(curve)}
				height={[216, 272]}
				label={`Gaussian density estimate from ${points.length} observations at bandwidth ${h}. Dashed curves show individual contributions.`}
				overlay={(frame) => (
					<DragPoints
						frame={frame}
						y={0}
						values={points}
						name={(i) => `Observation ${i + 1}`}
						color={primary}
						min={0}
						max={10}
						step={0.01}
						arrow={0.1}
						onChange={(i, x) =>
							setPoints((old) => old.map((p, j) => (i === j ? x : p)))
						}
					/>
				)}
			>
				{(frame) => (
					<>
						{points.map((point, i) => (
							<path
								// biome-ignore lint/suspicious/noArrayIndexKey: points move and can coincide, and only the last is added or removed
								key={i}
								d={linePath(
									estimate([point], h, "Gaussian", builderDomain, 360).map(
										(p) => ({
											x: frame.x(p.x),
											y: frame.y(p.y / points.length),
										}),
									),
								)}
								stroke={pencil}
								strokeDasharray="4 3"
								strokeWidth="1.45"
								opacity=".8"
								fill="none"
							/>
						))}
						<Density frame={frame} curve={curve} />
					</>
				)}
			</KdePlot>
			<BandwidthSlider value={h} onChange={setH} />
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
		</FigureFrame>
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
			return "Three peaks emerge from the same $1{,}200$ observations. Increase the bandwidth to see which pair merges first.";
		if (peaks === 2)
			return "Two peaks remain distinct. Try a smaller bandwidth to see where the third one appears.";
		if (peaks === 1)
			return "The estimate now has one broad peak. Reducing the bandwidth brings back finer detail.";
	}
	return "The curve combines $1{,}200$ observations. Try a different bandwidth to see how the peaks change.";
}

function Bandwidth() {
	const [kind, setKind] = useState<Kernel>("Gaussian");
	const [h, setH] = useState(0.5);
	const [overlay, setOverlay] = useState(true);
	const curve = useMemo(
		() => estimate(sample, h, kind, sampleDomain),
		[kind, h],
	);
	const bins = overlay ? original : [];
	return (
		<FigureFrame
			number={3}
			title="How much smoothing?"
			resetLabel="Reset bandwidth example"
			reset={() => {
				setKind("Gaussian");
				setH(0.5);
				setOverlay(true);
			}}
			caption={describe(curve, kind, h)}
			details={
				<p className="mt-1.5 text-pretty">
					Compare the four bandwidths. At wider settings, the tails can extend
					beyond the plot.
				</p>
			}
		>
			<Options
				wrap
				label="Kernel"
				names={kernels}
				renderName={(name) => (
					<span className="inline-flex items-center gap-1.5">
						<svg
							aria-hidden="true"
							viewBox="0 0 32 20"
							className="w-6 shrink-0"
							stroke="currentColor"
							strokeLinejoin="round"
							strokeWidth="1.8"
							fill="none"
						>
							<path d={shapes[name as Kernel]} />
						</svg>
						{name}
					</span>
				)}
				active={kernels.indexOf(kind)}
				select={(i) => setKind(kernels[i])}
			/>
			<div className="flex items-center justify-center gap-x-3 @xs:gap-x-5">
				<Legend items={[[purple, `${kind} KDE`]]} />
				<label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs text-muted-foreground @lg:text-sm">
					<input
						type="checkbox"
						className="size-4 accent-primary"
						checked={overlay}
						onChange={(e) => setOverlay(e.target.checked)}
					/>
					Histogram
				</label>
			</div>
			<KdePlot
				peak={Math.max(peakOf(curve), ...bins.map((bin) => bin.density))}
				label={`${kind} density estimate for 1,200 observations at bandwidth ${h}${overlay ? " over a 14-bin histogram" : ""}.`}
			>
				{(frame) => (
					<>
						<Bars frame={frame} bins={bins} of="density" faint />
						<Rug frame={frame} />
						<Density frame={frame} curve={curve} />
					</>
				)}
			</KdePlot>
			<BandwidthSlider value={h} onChange={setH} />
			<Options
				flush
				label="Bandwidth presets"
				names={bandwidths.map((v) => `$${v.toFixed(1)}$`)}
				accessibleName={(_, i) => `Bandwidth ${bandwidths[i]}`}
				active={bandwidths.indexOf(h)}
				select={(i) => setH(bandwidths[i])}
			/>
		</FigureFrame>
	);
}

const components = {
	index: () => (
		<FigureLinks
			sketches={sketches}
			labels={[["Histogram"], ["Build a KDE"], ["Bandwidth"]]}
		/>
	),
	histogram: Histogram,
	build: Builder,
	bandwidth: Bandwidth,
};
export type KdeView = keyof typeof components;
export default function Kde({ view }: { view: KdeView }) {
	const Component = components[view];
	return <Component />;
}
