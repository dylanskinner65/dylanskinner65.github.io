import { useId, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { SplitBar } from "@/features/nhl/components/split-bar";
import type { Game, Prediction } from "@/features/nhl/types";
import {
	dateLabel,
	recordedTime,
	scheduleLabel,
} from "@/features/nhl/utils/dates";
import {
	comparisonStart,
	type DailyForecast,
	forecastModels,
	forecastPlot,
	forecastWindow,
	matchesStart,
} from "@/features/nhl/utils/forecasts";
import { nhlDate, performancePath } from "@/features/nhl/utils/links";
import { knownVersion } from "@/features/nhl/utils/predictions";
import { cn } from "@/lib/utils";
import { Grid, Ticks } from "@/registry/visualization/axis";
import { ink, pencil } from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";
import {
	type Frame,
	linePath,
	plotFrame,
} from "@/registry/visualization/scale";
import { Scrubber } from "@/registry/visualization/scrubber";

function startNote(day: string, start: string) {
	return `The ${day} forecast used a different start time (${start}).`;
}

function percentage(value: number) {
	return `${(100 * value).toFixed(1)}%`;
}

export function Chances({
	game,
	model,
	label,
}: {
	game: Game;
	model: Prediction | DailyForecast;
	label: string;
}) {
	return (
		<>
			<div className="flex items-baseline justify-between gap-1 text-xl font-semibold tracking-tight @xs:text-2xl @md:text-3xl @xl:text-4xl">
				<strong className="font-semibold text-(--away)">
					<span className="sr-only">{game.away.abbrev} </span>
					{percentage(model.away_win_probability)}
				</strong>
				<span className="text-center text-xs font-medium tracking-normal text-muted-foreground @md:text-sm">
					{label}
				</span>
				<strong className="font-semibold text-(--home)">
					<span className="sr-only">{game.home.abbrev} </span>
					{percentage(model.home_win_probability)}
				</strong>
			</div>
			<SplitBar
				away={model.away_win_probability}
				home={model.home_win_probability}
				className="mt-1 h-2 overflow-hidden rounded-md"
			/>
		</>
	);
}

/** When a forecast was made and by which model. It follows the selection, so
 * the links to each model's scores are in `ModelKey`, which doesn't. */
export function Provenance({
	model,
	className,
}: {
	model: Prediction | DailyForecast;
	className?: string;
}) {
	const at = recordedTime(model.predicted_at);
	const version = knownVersion(model);
	const stage =
		"prediction_stage" in model && model.prediction_stage !== "in_game"
			? model.prediction_stage
			: undefined;
	const kind =
		stage === "closing" ? "Closing estimate" : stage ? "Estimate" : "Forecast";
	return (
		<div
			className={cn("text-xs leading-relaxed text-muted-foreground", className)}
		>
			<p>
				{at ? (
					<>
						{kind} generated{" "}
						<time dateTime={at.iso} className="whitespace-nowrap">
							{at.text}
						</time>
					</>
				) : (
					`${kind} time not recorded`
				)}
			</p>
			<p className="wrap-anywhere">
				{version ? (
					<>
						Model{" "}
						<code className="font-mono leading-none text-foreground">
							{version}
						</code>
					</>
				) : (
					"Model version not recorded"
				)}
			</p>
		</div>
	);
}

/** A forecast's dot. Its shape names the model, and a cross has no version. */
function Mark({
	x,
	y,
	r,
	shape,
	on,
}: {
	x: number;
	y: number;
	r: number;
	shape: number | null;
	on?: boolean;
}) {
	const look = {
		stroke: "currentColor",
		strokeWidth: 2,
		fill: on ? "currentColor" : "var(--card)",
	};
	if (shape === null)
		return (
			<path
				d={`M${x - r} ${y - r}l${2 * r} ${2 * r}m0 ${-2 * r}l${-2 * r} ${2 * r}`}
				stroke="currentColor"
				strokeWidth={on ? 3 : 2}
			/>
		);
	const kind = shape % 4;
	if (kind === 0) return <circle cx={x} cy={y} r={r} {...look} />;
	const w = r + 1;
	return (
		<path
			d={
				kind === 1
					? `M${x} ${y - w}l${w} ${w}l${-w} ${w}l${-w} ${-w}z`
					: kind === 2
						? `M${x - r} ${y - r}h${2 * r}v${2 * r}h${-2 * r}z`
						: `M${x} ${y - w}l${w} ${2 * r}h${-2 * w}z`
			}
			{...look}
		/>
	);
}

function ModelName({
	version,
	checkpoint,
}: {
	version: string | null;
	checkpoint?: "pregame" | "closing";
}) {
	if (!version) return <span className="min-w-0">Version not recorded</span>;
	return (
		<Link
			to={performancePath(version, checkpoint)}
			className="inline-flex min-h-6 min-w-0 items-center wrap-anywhere text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
		>
			<code className="min-w-0 font-mono">{version}</code>
			<span className="sr-only">
				{" "}
				{checkpoint === "closing"
					? "closing track record"
					: checkpoint
						? "pregame track record"
						: "track record"}
			</span>
		</Link>
	);
}

/**
 * Names the models in the order they made these forecasts, and links each to
 * its scores. It lists the whole range, never the selection: a mouse only
 * previews, so a link that followed it would change on the way to a click.
 * Asking here whether a model has been scored would load every model's results
 * on each game, so the performance page says.
 */
export function ModelKey({
	rows,
	estimate,
}: {
	rows: DailyForecast[];
	estimate?: Prediction;
}) {
	const { runs, versions } = useMemo(() => forecastModels(rows), [rows]);
	const title = useId();
	const tracker = estimate && knownVersion(estimate);
	return (
		<div className="mt-2 text-xs">
			<p id={title} className="text-muted-foreground">
				{versions.length || tracker
					? "Track record by model"
					: "No track record without a model version"}
			</p>
			<ul aria-labelledby={title}>
				{runs.map(({ version, shape, first, last }) => (
					<li key={first} className="flex min-h-6 items-center gap-2">
						<svg
							width="14"
							height="14"
							className="shrink-0 text-(--away)"
							aria-hidden="true"
						>
							<Mark x={7} y={7} r={3.5} shape={shape} />
						</svg>
						<ModelName version={version} />
						<span className="ml-auto shrink-0 text-muted-foreground">
							{scheduleLabel(first, false)}
							{last !== first && ` – ${scheduleLabel(last, false)}`}
						</span>
					</li>
				))}
				{estimate && (
					<li className="flex min-h-6 items-center gap-2">
						<span className="w-3.5 shrink-0" />
						<ModelName
							version={tracker ?? null}
							checkpoint={
								estimate.prediction_stage === "closing" ? "closing" : "pregame"
							}
						/>
						<span className="ml-auto shrink-0 text-muted-foreground">
							{estimate.prediction_stage === "closing"
								? "Closing estimate"
								: "Estimate"}
						</span>
					</li>
				)}
			</ul>
		</div>
	);
}

/** One mark per forecast. The line breaks where a day has none, and wherever
 * the same recorded model didn't make both for the same start time. */
function DailyPlot({
	frame,
	rows,
	index,
	endsOnly,
}: {
	frame: Frame;
	rows: DailyForecast[];
	index: number;
	/** Label only the first and last dates. */
	endsOnly: boolean;
}) {
	const shade = useId();
	const { points, segments, ticks } = useMemo(() => forecastPlot(rows), [rows]);
	const versions = useMemo(() => forecastModels(rows).versions, [rows]);
	const { top, bottom, x, y } = frame;
	const value = new Map(ticks.map((tick) => [tick.y, tick.value]));
	const heights = [...value.keys()];
	const shape = (row: DailyForecast) => {
		const version = knownVersion(row);
		return version ? versions.indexOf(version) : null;
	};
	const radius = points.length <= 20 ? 3.5 : versions.length > 1 ? 2.5 : 1.5;
	// The model or the start changed somewhere between two forecasts. Name each
	// one that has room. The key and the notes below the chart cover the rest.
	const changes: { at: number; label: number; name?: string }[] = [];
	let free = -Infinity;
	points.forEach((p, i) => {
		if (!p.changed && !p.moved) return;
		const name = !p.moved
			? "New model"
			: p.changed
				? "New model and start"
				: "New start time";
		// Half the width of the words at 12px, with some room to spare.
		const half = 10 + name.length * 3;
		const at = (x(points[i - 1].x) + x(p.x)) / 2;
		const label = Math.min(Math.max(at, half), frame.width - half);
		const fits = label - half >= free;
		if (fits) free = label + half;
		changes.push({ at, label, name: fits ? name : undefined });
	});
	return (
		<Drawing
			width={frame.width}
			height={frame.height}
			label="Daily win probabilities"
		>
			<Grid
				frame={frame}
				y={heights}
				baseline={ticks.find((tick) => tick.value === 50)?.y}
			/>
			<Ticks
				frame={frame}
				y={heights}
				formatY={(v) => `${value.get(v)}%`}
				side="right"
			/>
			{changes.map(({ at, label, name }) => (
				<g key={at}>
					<path d={`M${at} ${top - 6}V${bottom}`} stroke={ink} />
					{name && (
						<Label x={label} y={9} size={12} color={ink}>
							{name}
						</Label>
					)}
				</g>
			))}
			<g className="text-(--away)">
				<linearGradient
					id={shade}
					gradientUnits="userSpaceOnUse"
					x1="0"
					x2="0"
					y1={top}
					y2={bottom}
				>
					<stop stopColor="currentColor" stopOpacity=".25" />
					<stop offset="1" stopColor="currentColor" stopOpacity=".015" />
				</linearGradient>
				{segments.map((segment) => {
					const line = linePath(segment.map((p) => ({ x: x(p.x), y: y(p.y) })));
					const first = segment[0];
					return (
						<g key={first.x}>
							<path
								d={`${line}V${bottom}H${x(first.x)}Z`}
								fill={`url(#${shade})`}
							/>
							<path
								d={line}
								stroke="currentColor"
								strokeWidth="2.5"
								strokeLinejoin="round"
								fill="none"
							/>
						</g>
					);
				})}
				<path
					d={`M${x(points[index].x)} ${top}V${bottom}`}
					stroke={pencil}
					strokeDasharray="3 3"
				/>
				{points.map((p, i) => (
					<Mark
						key={p.x}
						x={x(p.x)}
						y={y(p.y)}
						r={i === index ? 5 : radius}
						shape={shape(rows[i])}
						on={i === index}
					/>
				))}
			</g>
			{points.map((p, i) => {
				if (endsOnly && i !== 0 && i !== rows.length - 1) return null;
				const date = rows[i].forecast_date;
				return (
					<Label
						key={date}
						x={x(p.x)}
						y={bottom + 20}
						size={12}
						weight={index === i ? 600 : 400}
						color={index === i ? ink : pencil}
					>
						{i === 0 || endsOnly
							? scheduleLabel(date, false)
							: Number(date.slice(-2))}
					</Label>
				);
			})}
		</Drawing>
	);
}

export function ForecastHistory({
	game,
	rows,
	estimate,
	archived = false,
}: {
	game: Game;
	rows: DailyForecast[];
	estimate?: Prediction;
	archived?: boolean;
}) {
	const [all, setAll] = useState(false);
	const [selection, setSelection] = useState<string>();
	const [hover, setHover] = useState<string>();
	const help = useId();
	const week = useMemo(() => forecastWindow(rows, false), [rows]);
	const visible = all ? rows : week;
	const { points } = useMemo(() => forecastPlot(visible), [visible]);
	const changes = points.some((point) => point.changed || point.moved);
	const last = visible.length - 1;
	const active = visible.findIndex(
		(row) => row.forecast_date === (hover ?? selection),
	);
	const index = active < 0 ? last : active;
	const current = visible[index];
	const { away, home } = game;
	const differentStart = !matchesStart(current, game.start_time);
	const hasReschedule = visible.some(
		(row) => !matchesStart(row, game.start_time),
	);
	const original = differentStart
		? recordedTime(current.scheduled_start)?.text
		: null;
	const newest = visible[last];
	const newestStart = matchesStart(newest, game.start_time)
		? undefined
		: recordedTime(newest.scheduled_start)?.text;
	const day = scheduleLabel(current.forecast_date, false);
	const headline = index === last ? estimate : undefined;
	const label = headline
		? headline.prediction_stage === "closing"
			? "Closing estimate"
			: "Game-day estimate"
		: archived
			? `Pregame · ${day}`
			: index !== last || differentStart || current.forecast_date !== nhlDate()
				? `${day} forecast`
				: "Win probability";
	const version = knownVersion(current);
	const start = comparisonStart(visible, index);
	const first = visible[start ?? index];
	const difference =
		(current.away_win_probability - first.away_win_probability) * 100;
	const movement =
		Math.abs(difference) < 0.05
			? "0.0"
			: `${difference > 0 ? "+" : ""}${difference.toFixed(1)}`;
	const baseline = scheduleLabel(first.forecast_date, false);

	const nearest = (x: number) =>
		points.reduce(
			(best, p, i) =>
				Math.abs(p.x - x) < Math.abs(points[best].x - x) ? i : best,
			0,
		);
	const select = (i: number) => {
		setHover(undefined);
		setSelection(i === last ? undefined : visible[i].forecast_date);
	};
	return (
		<section aria-label="Daily forecast">
			<Chances game={game} model={headline ?? current} label={label} />
			<Provenance model={headline ?? current} className="mt-2" />
			{/* About the newest forecast whatever is on show, so it holds still. */}
			{newestStart && (
				<p className="mt-2 text-xs text-muted-foreground">
					{startNote(scheduleLabel(newest.forecast_date, false), newestStart)}
				</p>
			)}
			<div className="mt-4 mb-1 flex min-h-9 flex-wrap items-center justify-between gap-x-2">
				<h2 className="font-serif text-xl italic tracking-tight @md:text-2xl">
					Daily forecast
				</h2>
				{week.length < rows.length && (
					<Button
						variant="link"
						size="sm"
						className="mr-auto min-h-11 px-1"
						aria-label={all ? "Show last 7 days" : "Show all daily forecasts"}
						aria-expanded={all}
						onClick={() => {
							setAll(!all);
							setSelection(undefined);
							setHover(undefined);
						}}
					>
						{all ? "7 days" : "Show all"}
					</Button>
				)}
				{last > 0 && (start === null || (start === index && index > 0)) && (
					<span className="text-right text-xs font-medium @md:text-sm">
						{start === null ? "No comparison" : "Starting point"}{" "}
						<span className="block text-xs font-normal text-muted-foreground @md:inline">
							{start === null
								? "version missing"
								: points[index].changed
									? "new model"
									: points[index].moved
										? "new start time"
										: "for this model"}
						</span>
					</span>
				)}
				{last > 0 && start !== null && (start < index || index === 0) && (
					<span
						className="text-right text-xs font-medium text-(--away) @md:text-sm"
						title={`Change in percentage points since ${baseline}, same model and start time`}
					>
						{away.abbrev} {movement} <span aria-hidden="true">pp</span>
						<span className="sr-only">percentage points</span>{" "}
						<span className="block text-xs font-normal text-muted-foreground @md:inline">
							since {baseline}
						</span>
					</span>
				)}
			</div>
			<div className="flex items-center justify-between gap-1 text-xs">
				<span className="flex items-center gap-1.5 text-muted-foreground">
					<span className="size-2 rounded-full bg-(--away)" />
					{away.abbrev} win chance
				</span>
				<strong className="font-semibold @md:text-sm">
					{day} · {percentage(current.away_win_probability)}
				</strong>
			</div>
			{last === 0 ? (
				<p className="mt-2 text-xs text-muted-foreground">
					One forecast in this range.
				</p>
			) : (
				<>
					<p id={help} className="sr-only">
						Use the arrow keys to move by forecast, Home for the first and End
						for the latest. Change is measured only between forecasts in a row
						from the same recorded model for the same start time.
					</p>
					<div className="mt-1">
						<Canvas>
							{(width) => {
								const band = changes ? 18 : 0;
								const frame = plotFrame({
									width,
									height: (width < 448 ? 140 : 156) + band,
									margin: { top: 12 + band, right: 44, bottom: 32, left: 20 },
									x: [0, 100],
									y: [100, 0],
								});
								return (
									<Scrubber
										name="Daily win probabilities"
										count={visible.length}
										index={index}
										valueText={`${dateLabel(current.forecast_date)}, ${away.abbrev} ${percentage(current.away_win_probability)}, ${home.abbrev} ${percentage(current.home_win_probability)}, ${version ? `${points[index].changed ? "new model" : "model"} ${version}` : "model version not recorded"}${points[index].moved ? ", new start time" : ""}${original ? `, forecast assumed a start of ${original}` : ""}`}
										describedBy={help}
										size={frame}
										nearest={(point) => nearest(frame.x.invert(point.x))}
										preview={(i) =>
											setHover(
												i === null ? undefined : visible[i].forecast_date,
											)
										}
										select={select}
										onEscape={() => select(last)}
										hoverOnly
									>
										<DailyPlot
											frame={frame}
											rows={visible}
											index={index}
											endsOnly={all}
										/>
									</Scrubber>
								);
							}}
						</Canvas>
					</div>
					{points.some((point) => point.gap) && (
						<p className="mt-1 text-xs text-muted-foreground">
							Gaps mark days without a forecast.
						</p>
					)}
					{points.some((point) => point.split || point.moved) && (
						<p className="mt-1 text-xs text-muted-foreground">
							Lines and changes only join forecasts from the same recorded model
							for the same start time.
						</p>
					)}
				</>
			)}
			<ModelKey rows={visible} estimate={estimate} />
			{/* These lines follow the selection, so they come after the links. */}
			{hasReschedule && (!newestStart || index !== last) && (
				<p className="mt-2 text-xs text-muted-foreground">
					{original
						? startNote(day, original)
						: "Start times differ across these forecasts."}
				</p>
			)}
			{/* The headline is the tracker's, so the daily one needs its own. It
			    keeps its space while an earlier forecast is on show above. */}
			{estimate && (
				<Provenance
					model={current}
					className={cn("mt-3", !headline && "invisible")}
				/>
			)}
		</section>
	);
}
