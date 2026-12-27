import { type ReactNode, useState } from "react";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import { Grid, Ticks } from "@/registry/visualization/axis";
import {
	blue,
	gold,
	green,
	ink,
	orange,
	paper,
	pencil,
	primary,
	purple,
	rose,
	rule,
	teal,
} from "@/registry/visualization/colors";
import {
	BarOptions,
	Options,
	Readouts,
	Slider,
	StepArrow,
	Stepper,
} from "@/registry/visualization/controls";
import { Canvas, Clip, Drawing, Label } from "@/registry/visualization/drawing";
import { fmt, signed } from "@/registry/visualization/format";
import {
	DragHandle,
	DragPoints,
	Inspector,
} from "@/registry/visualization/interaction";
import { Interval } from "@/registry/visualization/interval";
import { Legend } from "@/registry/visualization/legend";
import { Plot } from "@/registry/visualization/plot";
import {
	MathLabel,
	PlotLabel,
	PlotTooltip,
} from "@/registry/visualization/plot-label";
import {
	type Rotation,
	RotationControls,
	RotationHandle,
	useRotation,
} from "@/registry/visualization/rotation";
import {
	clamp,
	curvePath,
	isNarrow,
	linePath,
	plotFrame,
	snap,
} from "@/registry/visualization/scale";
import { Scrubber } from "@/registry/visualization/scrubber";
import { SizedCanvas } from "@/registry/visualization/sized-canvas";
import { Equation, Workings } from "@/registry/visualization/workings";

const functions = [
	{
		name: "Square",
		f: (x: number) => x ** 2 / 2,
		slope: (x: number) => x,
		tex: "f(x)=\\tfrac12x^2",
	},
	{
		name: "Cosine",
		f: (x: number) => 2 - 2 * Math.cos(x),
		slope: (x: number) => 2 * Math.sin(x),
		tex: "f(x)=2-2\\cos x",
	},
];
const point = { min: -2.5, max: 2.5, step: 0.05 };

function PressCurve() {
	const [choice, choose] = useState(0);
	const [at, move] = useState(1.5);
	const { f, slope, tex } = functions[choice];
	const tangent = (x: number) => f(at) + slope(at) * (x - at);
	return (
		<FigureFrame
			number={1}
			title="Press, tap or drag a curve"
			resetLabel="Reset tangent"
			reset={() => {
				choose(0);
				move(1.5);
			}}
			caption={
				<>
					Plot, Options, Legend, Readouts and Slider. The slider and the plot
					set the same value, so the figure works with a keyboard. The curve is{" "}
					<Tex>{tex}</Tex>.
				</>
			}
		>
			<Options
				label="Function"
				names={functions.map((f) => f.name)}
				active={choice}
				select={choose}
			/>
			<Legend
				items={[
					[ink, "Function"],
					[blue, "Tangent", "dash"],
				]}
			/>
			<Plot
				x={{ domain: [-3, 3], ticks: [-3, -2, -1, 0, 1, 2, 3], title: "Input" }}
				y={{ domain: [-1, 5], ticks: [-1, 0, 1, 2, 3, 4, 5] }}
				label={`At ${fmt(at, 2)} the function is ${fmt(f(at), 2)} and its slope is ${fmt(slope(at), 2)}.`}
				pick={(p) => move(snap(p.x, point))}
			>
				{({ x, y, top, bottom }) => (
					<>
						<path
							d={curvePath(-3, 3, x, (v) => y(f(v)), top, bottom)}
							fill="none"
							stroke={ink}
							strokeWidth={2.6}
						/>
						<path
							d={curvePath(-3, 3, x, (v) => y(tangent(v)), top, bottom)}
							fill="none"
							stroke={blue}
							strokeWidth={2.6}
							strokeDasharray="6 5"
						/>
						<circle
							cx={x(at)}
							cy={y(f(at))}
							r={5.5}
							fill={ink}
							stroke={paper}
							strokeWidth={1.5}
						/>
					</>
				)}
			</Plot>
			<Readouts
				items={[
					["Input", fmt(at, 2), ink],
					["Value", fmt(f(at), 2), ink],
					["Slope", signed(slope(at), 2), blue],
				]}
			/>
			<Slider
				label={
					<>
						Input <Tex>x</Tex>
					</>
				}
				name="Input x"
				value={at}
				onChange={move}
				{...point}
			/>
		</FigureFrame>
	);
}

const data = [
	2.1, 1.4, 3.6, 3.1, 4.9, 4.2, 6.4, 5.3, 7.7, 6.9, 8.8, 8.1, 9.3,
].map((y, i) => ({ x: 0.5 + i * 0.75, y }));
const ends = { min: 0, max: 10, step: 0.1 };

function DragLine() {
	const [from, setFrom] = useState(3);
	const [to, setTo] = useState(8);
	const line = (x: number) => from + ((to - from) * x) / 10;
	const error = data.reduce((sum, p) => sum + (p.y - line(p.x)) ** 2, 0);
	return (
		<FigureFrame
			number={2}
			title="Drag a handle"
			resetLabel="Reset line"
			reset={() => {
				setFrom(3);
				setTo(8);
			}}
			caption="Two DragHandles in a Plot overlay. Each one is a 44px target with a name, a value and arrow keys. Clip cuts the marks off at the edge of the data area. Workings folds the arithmetic away under the caption."
			details={
				<Workings>
					<p>Square each gap between a point and the line, then add them.</p>
					<Equation>{`\\sum_{i=1}^{${data.length}}(y_i-\\hat y_i)^2\\approx${fmt(error, 2)}`}</Equation>
				</Workings>
			}
		>
			<Legend
				items={[
					[ink, "Data", "dot"],
					[primary, "Line"],
					[purple, "Error"],
				]}
			/>
			<Plot
				x={{ domain: [0, 10], ticks: [0, 2, 4, 6, 8, 10] }}
				y={{ domain: [0, 10], ticks: [0, 2, 4, 6, 8, 10] }}
				margin={{ left: 34, right: 24, bottom: 28 }}
				height={[248, 320]}
				label={`A line from ${fmt(from, 1)} to ${fmt(to, 1)} through ${data.length} points, with a squared error of ${fmt(error, 2)}.`}
				overlay={(frame) => (
					<>
						<DragHandle
							frame={frame}
							axis="y"
							at={{ x: 0, y: from }}
							name="Left end of the line"
							color={primary}
							onChange={setFrom}
							{...ends}
						/>
						<DragHandle
							frame={frame}
							axis="y"
							at={{ x: 10, y: to }}
							name="Right end of the line"
							color={primary}
							onChange={setTo}
							{...ends}
						/>
					</>
				)}
			>
				{(frame) => (
					<>
						<Clip frame={frame}>
							{data.map((p) => (
								<path
									key={p.x}
									d={`M${frame.x(p.x)} ${frame.y(p.y)}V${frame.y(line(p.x))}`}
									stroke={purple}
									strokeWidth={2}
								/>
							))}
							<path
								d={linePath(
									[0, 10].map((v) => ({ x: frame.x(v), y: frame.y(line(v)) })),
								)}
								stroke={primary}
								strokeWidth={2.8}
							/>
						</Clip>
						{data.map((p) => (
							<circle
								key={p.x}
								cx={frame.x(p.x)}
								cy={frame.y(p.y)}
								r={4.2}
								fill={ink}
								stroke={paper}
							/>
						))}
					</>
				)}
			</Plot>
			<Readouts
				fitted
				items={[
					["Line", `\\hat y=${fmt(from, 1)}+${fmt((to - from) / 10, 2)}x`, ink],
					["Squared error", fmt(error, 2), purple],
				]}
			/>
		</FigureFrame>
	);
}

const bars = [38, 12, 7, 21, 30, 16, 9, 27, 34, 41];

function InspectBars() {
	const [index, select] = useState<number | null>(null);
	const pick = (x: number) => select(clamp(Math.floor(x), 0, bars.length - 1));
	return (
		<FigureFrame
			number={3}
			title="Inspect a value"
			resetLabel="Clear selection"
			reset={() => select(null)}
			caption="Inspector gives the bars one keyboard stop with a spoken value. PlotTooltip shows the same value on hover, tap or focus, and stays inside the plot at both ends."
		>
			<Plot
				x={{
					domain: [0, 10],
					ticks: [0, 2, 4, 6, 8, 10],
					title: "Hour",
				}}
				y={{
					domain: [0, 45],
					ticks: [0, 15, 30, 45],
					format: (v) => `${v}\\%`,
				}}
				margin={{ left: 44 }}
				label={`Ten bars between 7 and 41 percent. ${index === null ? "The last is the tallest." : `Hour ${index + 1} is ${bars[index]} percent.`}`}
				pick={(p) => pick(p.x)}
				hover={(p) => (p ? pick(p.x) : select(null))}
				overlay={(frame) => (
					<>
						<Inspector
							name="Inspect an hour"
							count={bars.length}
							index={index}
							select={select}
							valueText={(i) => `Hour ${i + 1}, ${bars[i]} percent`}
						/>
						{index !== null && (
							<PlotTooltip
								frame={frame}
								x={frame.x(index + 0.5)}
								y={frame.y(bars[index])}
							>
								Hour <Tex>{index + 1}</Tex> · <Tex>{`${bars[index]}\\%`}</Tex>{" "}
								of the total
							</PlotTooltip>
						)}
					</>
				)}
			>
				{({ x, y, bottom }) =>
					bars.map((v, i) => (
						<rect
							key={v}
							x={x(i) + 2}
							y={y(v)}
							width={x(1) - x(0) - 4}
							height={bottom - y(v)}
							fill={teal}
							fillOpacity={i === index ? 1 : 0.55}
						/>
					))
				}
			</Plot>
		</FigureFrame>
	);
}

const sums = Array.from({ length: 11 }, (_, n) => 1 - 0.5 ** n);

function StepSums() {
	const [n, step] = useState(3);
	return (
		<FigureFrame
			number={4}
			title="Move through steps"
			resetLabel="Reset steps"
			reset={() => step(3)}
			caption="Stepper, with a slider for a long run and without one for a short run. PlotLabel sets the maths beside its mark."
		>
			<Plot
				x={{ domain: [0, 10], ticks: [0, 2, 4, 6, 8, 10], title: "Terms" }}
				y={{ domain: [0, 1.1], ticks: [0, 0.5, 1] }}
				label={`After ${n} terms the sum is ${fmt(sums[n])}.`}
				overlay={(frame) => (
					<PlotLabel
						frame={frame}
						x={frame.right - 8}
						y={frame.y(1) + 24}
						anchor="end"
						color={green}
					>
						{"\\textstyle\\sum_{k=1}^{n}2^{-k}\\to1"}
					</PlotLabel>
				)}
			>
				{({ x, y }) => {
					const at = sums.map((v, i) => ({ x: x(i), y: y(v) }));
					return (
						<>
							<path d={linePath(at)} fill="none" stroke={rule} />
							<path
								d={linePath(at.slice(0, n + 1))}
								fill="none"
								stroke={green}
								strokeWidth={2.6}
							/>
							{at.slice(0, n + 1).map((p, i) => (
								<circle
									key={p.x}
									cx={p.x}
									cy={p.y}
									r={i === n ? 5.5 : 3.5}
									fill={green}
									stroke={paper}
									strokeWidth={1.5}
								/>
							))}
						</>
					);
				}}
			</Plot>
			<Stepper
				value={n}
				max={10}
				onChange={step}
				text={`${n} terms`}
				previous="Remove a term"
				next="Add a term"
				slider="Number of terms"
			/>
			<Stepper
				value={Math.min(n, 4)}
				min={1}
				max={4}
				onChange={step}
				text={`Step ${clamp(n, 1, 4)} of 4`}
				previous="Previous step"
				next="Next step"
			/>
		</FigureFrame>
	);
}

const inks = [
	["blue", blue],
	["orange", orange],
	["green", green],
	["rose", rose],
	["purple", purple],
	["teal", teal],
	["gold", gold],
];

function DrawFreely() {
	const [side, setSide] = useState(3);
	return (
		<FigureFrame
			number={5}
			title="Draw without axes"
			resetLabel="Reset triangle"
			reset={() => setSide(3)}
			caption="Canvas and Drawing give a measured SVG for diagrams. Label sets words and PlotLabel sets maths, each with a start, middle or end anchor."
		>
			<Legend items={inks.map(([name, color]) => [color, name, "dot"])} />
			<Canvas max={620}>
				{(width) => {
					const frame = { width, height: isNarrow(width) ? 220 : 260 };
					const base = frame.height - 36,
						left = width * 0.2,
						right = width * 0.8,
						top = base - ((base - 30) * side) / 4;
					return (
						<>
							<Drawing
								{...frame}
								label={`A right triangle with sides a and b and hypotenuse c. Side b is ${fmt(side, 1)}.`}
							>
								<path
									d={`M${left} ${base}H${right}V${top}Z`}
									fill={blue}
									fillOpacity={0.1}
									stroke={blue}
									strokeWidth={2.2}
									strokeLinejoin="round"
								/>
								<path
									d={`M${right - 14} ${base}v-14h14`}
									fill="none"
									stroke={pencil}
								/>
								<Label x={left} y={frame.height - 8} anchor="start">
									Start
								</Label>
								<Label x={width / 2} y={frame.height - 8} color={pencil}>
									Middle
								</Label>
								<Label x={right} y={frame.height - 8} anchor="end">
									End
								</Label>
							</Drawing>
							<PlotLabel frame={frame} x={width / 2} y={base - 14}>
								a
							</PlotLabel>
							<PlotLabel
								frame={frame}
								x={right + 12}
								y={(base + top) / 2}
								anchor="start"
							>
								b
							</PlotLabel>
							<PlotLabel
								frame={frame}
								x={width / 2 - 14}
								y={(base + top) / 2 - 10}
								anchor="end"
								size={16}
								color={blue}
							>
								{"c=\\sqrt{a^2+b^2}"}
							</PlotLabel>
						</>
					);
				}}
			</Canvas>
			<Slider
				label={
					<>
						Side <Tex>b</Tex>
					</>
				}
				name="Side b"
				value={side}
				min={1}
				max={4}
				step={0.1}
				format={(v) => fmt(v, 1)}
				onChange={setSide}
			/>
		</FigureFrame>
	);
}

const spots = [1.5, 4, 4.8, 8];
const places = { min: 0, max: 10, step: 0.01 };

function MovePoints() {
	const [points, setPoints] = useState(spots);
	const mean = points.reduce((a, b) => a + b) / points.length;
	const gap = Math.sqrt(
		points.reduce((sum, p) => sum + (p - mean) ** 2, 0) / points.length,
	);
	return (
		<FigureFrame
			number={6}
			title="Move several points"
			resetLabel="Reset points"
			reset={() => setPoints(spots)}
			caption="DragPoints takes the nearest point, so two can sit closer than a fingertip. Arrow keys move one by $0.1$, or by $0.01$ with Shift. Captions and labels can hold maths between dollar signs."
		>
			<Plot
				x={{ domain: [-0.4, 10.4], ticks: [0, 2, 4, 6, 8, 10] }}
				y={{ domain: [0, 1], ticks: [] }}
				margin={{ left: 12, bottom: 34 }}
				height={[150, 180]}
				label={`Points at ${points.map((p) => fmt(p, 2)).join(", ")}, with a mean of ${fmt(mean, 2)}.`}
				overlay={(frame) => (
					<>
						<PlotLabel
							frame={frame}
							x={frame.x(mean)}
							y={frame.top + 8}
							color={blue}
							halo
						>
							{`Mean $${fmt(mean, 2)}$`}
						</PlotLabel>
						<DragPoints
							frame={frame}
							y={0.12}
							values={points}
							name={(i) => `Point ${i + 1}`}
							color={primary}
							arrow={0.1}
							onChange={(i, v) =>
								setPoints(points.map((p, j) => (i === j ? v : p)))
							}
							{...places}
						/>
					</>
				)}
			>
				{({ x, y, top, bottom }) => (
					<>
						<rect
							x={x(mean - gap)}
							y={y(0.6)}
							width={x(2 * gap) - x(0)}
							height={bottom - y(0.6)}
							fill={blue}
							fillOpacity={0.12}
						/>
						<path
							d={`M${x(mean)} ${top + 18}V${bottom}`}
							stroke={blue}
							strokeWidth={2}
							strokeDasharray="6 5"
						/>
					</>
				)}
			</Plot>
			<Readouts
				items={[
					["Mean $\\bar x$", fmt(mean, 2), blue],
					["Spread $\\sigma$", fmt(gap, 2), blue],
				]}
			/>
		</FigureFrame>
	);
}

const numbers = Array.from({ length: 12 }, (_, i) => i + 1);
const groups = [
	{ name: "Even", value: 1 / 2, has: (n: number) => n % 2 === 0 },
	{
		name: "Prime",
		value: 5 / 12,
		has: (n: number) => /^(2|3|5|7|11)$/.test(`${n}`),
	},
	{
		name: "Square",
		value: 1 / 4,
		has: (n: number) => Number.isInteger(n ** 0.5),
	},
];

function CompareChoices() {
	const [active, select] = useState(0);
	const { name, has } = groups[active];
	return (
		<FigureFrame
			number={7}
			title="Compare choices by a number"
			resetLabel="Reset group"
			reset={() => select(0)}
			caption="BarOptions, and StepArrow to move through the same choices. MathLabel is a PlotLabel that a mark can carry with it inside a Drawing."
		>
			<div className="flex items-center justify-center gap-3">
				<StepArrow
					to="previous"
					label="Previous group"
					disabled={active === 0}
					onClick={() => select(active - 1)}
				/>
				<Legend items={[[green, `${name} numbers`, "dot"]]} />
				<StepArrow
					to="next"
					label="Next group"
					disabled={active === groups.length - 1}
					onClick={() => select(active + 1)}
				/>
			</div>
			<Canvas max={520}>
				{(width) => (
					<Drawing
						width={width}
						height={112}
						label={`${name} numbers from 1 to 12: ${numbers.filter(has).join(", ")}.`}
					>
						{numbers.map((n, i) => {
							const x = ((i % 6) + 0.5) * (width / 6),
								y = i < 6 ? 30 : 82;
							return (
								<g key={n}>
									<circle
										cx={x}
										cy={y}
										r={17}
										fill={has(n) ? green : "none"}
										stroke={has(n) ? green : rule}
									/>
									<MathLabel x={x} y={y} color={has(n) ? paper : pencil}>
										{n}
									</MathLabel>
								</g>
							);
						})}
					</Drawing>
				)}
			</Canvas>
			<BarOptions
				label="Share of the numbers"
				hint="Out of twelve"
				items={groups}
				valueName="share"
				domain={[0, 0.6]}
				active={active}
				select={select}
			/>
		</FigureFrame>
	);
}

const weeks = [44, 47, 43, 52, 58, 55, 61, 66, 63, 70].map((value, i) => ({
	value,
	spread: 14 - i,
}));

function ScrubDashboard() {
	const [chosen, choose] = useState(weeks.length - 1);
	const [preview, setPreview] = useState<number | null>(null);
	const at = preview ?? chosen;
	const { value, spread } = weeks[at];
	return (
		<FigureFrame
			number={8}
			title="Scrub a dashboard chart"
			resetLabel="Show the latest week"
			reset={() => choose(weeks.length - 1)}
			caption="Scrubber keeps its selection after the pointer leaves. SizedCanvas takes its height from CSS. Grid, Ticks, Interval and Legend draw the rest without loading KaTeX, so dashboards can use all of them."
		>
			<SizedCanvas className="h-56 @lg:h-72">
				{(size) => {
					const frame = plotFrame({
						...size,
						x: [1, weeks.length],
						y: [20, 80],
						margin: { left: 44, right: 12, top: 12, bottom: 28 },
					});
					const { x, y } = frame;
					return (
						<Scrubber
							name="Forecast by week"
							count={weeks.length}
							index={at}
							from={chosen}
							valueText={`Week ${at + 1}, ${value}%, give or take ${spread}`}
							size={size}
							nearest={(p) =>
								clamp(Math.round(x.invert(p.x)) - 1, 0, weeks.length - 1)
							}
							preview={setPreview}
							select={(i) => {
								setPreview(null);
								choose(i);
							}}
						>
							<Drawing {...size} label="Forecast by week">
								<Grid frame={frame} y={[20, 40, 60, 80]} baseline={20} />
								<Ticks
									frame={frame}
									x={[1, 4, 7, 10]}
									y={[20, 40, 60, 80]}
									formatY={(v) => `${v}%`}
								/>
								<path
									d={linePath(
										weeks.map((w, i) => ({ x: x(i + 1), y: y(w.value) })),
									)}
									fill="none"
									stroke={blue}
									strokeWidth={2.5}
								/>
								<Interval
									axis="y"
									at={x(at + 1)}
									low={y(value - spread)}
									high={y(value + spread)}
									value={y(value)}
									color={blue}
								/>
							</Drawing>
						</Scrubber>
					);
				}}
			</SizedCanvas>
			<Legend
				compact
				items={[
					[blue, "Forecast"],
					[
						blue,
						"Likely range",
						<svg key="range" width="10" height="16" aria-hidden="true">
							<Interval
								axis="y"
								at={5}
								low={15}
								high={1}
								value={8}
								color={blue}
								radius={2.5}
							/>
						</svg>,
					],
				]}
			/>
		</FigureFrame>
	);
}

const surfaces = [
	{ name: "Bowl", f: (x: number, y: number) => x ** 2 + y ** 2 - 1 },
	{ name: "Saddle", f: (x: number, y: number) => x ** 2 - y ** 2 },
	{ name: "Hill", f: (x: number, y: number) => 1 - x ** 2 - y ** 2 },
];
const cells = 12;
const tile = 2 / cells;
const tiles = Array.from({ length: cells ** 2 }, (_, n) => ({
	n,
	x: (n % cells) * tile - 1,
	y: Math.floor(n / cells) * tile - 1,
}));

/** A square sheet, drawn from back to front. */
function TurningSheet({
	surface: { name, f },
	color,
	rotation,
}: {
	surface: (typeof surfaces)[number];
	color: string;
	rotation: Rotation;
}) {
	const angle = (rotation.angle * Math.PI) / 180,
		tilt = (rotation.tilt * Math.PI) / 180;
	const near = (x: number, y: number) =>
		x * Math.sin(angle) + y * Math.cos(angle);
	const what = name.toLowerCase();
	return (
		<Canvas max={560}>
			{(width) => {
				const height = isNarrow(width) ? 240 : 290;
				const scale = Math.min(width, 1.2 * height) / 3.4;
				const project = (x: number, y: number, z = f(x, y)) => ({
					x: width / 2 + scale * (x * Math.cos(angle) - y * Math.sin(angle)),
					y:
						height / 2 +
						scale * (near(x, y) * Math.sin(tilt) - 0.4 * z * Math.cos(tilt)),
				});
				return (
					<div className="relative">
						<Drawing width={width} height={height} label={`A ${what}`}>
							{[...tiles]
								.sort((a, b) => near(a.x, a.y) - near(b.x, b.y))
								.map(({ n, x, y }) => {
									const d = `${linePath([
										project(x, y),
										project(x + tile, y),
										project(x + tile, y + tile),
										project(x, y + tile),
									])}Z`;
									return (
										<g key={n} strokeLinejoin="round">
											<path d={d} fill={paper} />
											<path
												d={d}
												fill={color}
												fillOpacity={0.16}
												stroke={color}
											/>
										</g>
									);
								})}
							<MathLabel {...project(1.2, 0, f(1, 0))} halo>
								x
							</MathLabel>
							<MathLabel {...project(0, 1.2, f(0, 1))} halo>
								y
							</MathLabel>
						</Drawing>
						<RotationHandle rotation={rotation} name={`Rotate the ${what}`} />
					</div>
				);
			}}
		</Canvas>
	);
}

function TurnSurface() {
	const [choice, choose] = useState(0);
	const rotation = useRotation({ initialAngle: 32, initialTilt: 29 });
	return (
		<FigureFrame
			number={9}
			title="Turn a surface"
			resetLabel="Reset surface"
			reset={() => {
				choose(0);
				rotation.reset();
			}}
			caption="useRotation turns this while it is on screen. Drag it, or use the arrow keys, to hold it where you want. That view stays when the shape changes."
		>
			<Options
				label="Surface"
				names={surfaces.map((s) => s.name)}
				active={choice}
				select={choose}
			/>
			<TurningSheet
				surface={surfaces[choice]}
				color={blue}
				rotation={rotation}
			/>
			<RotationControls rotation={rotation} />
		</FigureFrame>
	);
}

function TurnOneWay() {
	const rotation = useRotation({ initialAngle: 60, fixedTilt: true });
	return (
		<FigureFrame
			number={10}
			title="Turn it one way"
			resetLabel="Reset saddle"
			reset={rotation.reset}
			caption="The same pieces with a fixed tilt. This figure has its own useRotation, so it carries on when the one above stops."
		>
			<TurningSheet surface={surfaces[1]} color={orange} rotation={rotation} />
			<RotationControls rotation={rotation} />
		</FigureFrame>
	);
}

/** Matches the frame that prose gives a figure in a post. */
function Demo({ number, children }: { number: number; children: ReactNode }) {
	return (
		<figure
			id={`figure-${number}`}
			aria-labelledby={`figure-${number}-heading`}
			tabIndex={-1}
			className="@container scroll-mt-4 border-y pb-4 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-ring"
		>
			{children}
		</figure>
	);
}

/** Every shared figure component. The router only adds this page in development. */
export function VisualizationShowcase() {
	useDocumentMeta({
		title: "Figure components",
		description: "The shared figure components, for development.",
	});
	return (
		<div className="space-y-12">
			<header className="space-y-3">
				<h1 className="font-serif text-4xl italic tracking-tight">
					Figure components
				</h1>
				<p className="max-w-[64ch] text-muted-foreground">
					Everything in src/registry/visualization. The rules are in DESIGN.md
					under Figures. This page isn’t in the production build.
				</p>
			</header>
			{[
				PressCurve,
				DragLine,
				InspectBars,
				StepSums,
				DrawFreely,
				MovePoints,
				CompareChoices,
				ScrubDashboard,
				TurnSurface,
				TurnOneWay,
			].map((Figure, i) => (
				<Demo key={Figure.name} number={i + 1}>
					<Figure />
				</Demo>
			))}
		</div>
	);
}
