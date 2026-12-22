import { type PointerEvent, useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Game, Prediction } from "@/features/nhl/types";
import { dateLabel, scheduleLabel } from "@/features/nhl/utils/dates";
import {
	type DailyForecast,
	forecastPlot,
	forecastWindow,
	matchesStart,
} from "@/features/nhl/utils/forecasts";
import { nhlDate } from "@/features/nhl/utils/links";
import { cn } from "@/lib/utils";

const originalStart = new Intl.DateTimeFormat("en-US", {
	timeZone: "America/New_York",
	month: "short",
	day: "numeric",
	year: "numeric",
	hour: "numeric",
	minute: "2-digit",
});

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
			<div
				aria-hidden="true"
				className="mt-1 flex h-2 gap-0.5 overflow-hidden rounded-md"
			>
				<div
					className="bg-(--away)"
					style={{ flex: model.away_win_probability }}
				/>
				<div
					className="bg-(--home)"
					style={{ flex: model.home_win_probability }}
				/>
			</div>
		</>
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
	const plot = useRef<HTMLDivElement>(null);
	const touch = useRef<{ id: number; x: number; y: number } | null>(null);
	const shade = useId();
	const help = useId();
	const week = useMemo(() => forecastWindow(rows, false), [rows]);
	const visible = all ? rows : week;
	const { points, segments, ticks } = useMemo(
		() => forecastPlot(visible),
		[visible],
	);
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
		? originalStart.format(new Date(current.scheduled_start))
		: null;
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
	const difference =
		(current.away_win_probability - visible[0].away_win_probability) * 100;
	const movement =
		Math.abs(difference) < 0.05
			? "0.0"
			: `${difference > 0 ? "+" : ""}${difference.toFixed(1)}`;
	const baseline = scheduleLabel(visible[0].forecast_date, false);

	function pick(event: PointerEvent<HTMLDivElement>) {
		const rect = plot.current?.getBoundingClientRect();
		if (!rect?.width) return;
		const x = ((event.clientX - rect.left) / rect.width) * 100;
		const nearest = points.reduce(
			(best, p, i) =>
				Math.abs(p.x - x) < Math.abs(points[best].x - x) ? i : best,
			0,
		);
		return visible[nearest].forecast_date;
	}
	return (
		<section aria-label="Daily forecast">
			<Chances game={game} model={headline ?? current} label={label} />
			{hasReschedule && (
				<p className="mt-2 text-xs text-muted-foreground">
					{original
						? `The ${day} forecast used a different start time (${original} ET).`
						: "Start times differ across these forecasts."}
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
				{last > 0 && (
					<span
						className="text-right text-xs font-medium text-(--away) @md:text-sm"
						title={`Change in percentage points since ${baseline}`}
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
						for the latest. Change is measured from {baseline}.
					</p>
					<div
						role="slider"
						tabIndex={0}
						aria-label="Daily win probabilities"
						aria-valuemin={1}
						aria-valuemax={visible.length}
						aria-valuenow={index + 1}
						aria-valuetext={`${dateLabel(current.forecast_date)}, ${away.abbrev} ${percentage(current.away_win_probability)}, ${home.abbrev} ${percentage(current.home_win_probability)}${original ? `, forecast assumed a start of ${original} Eastern` : ""}`}
						aria-describedby={help}
						className="mt-1 cursor-crosshair touch-pan-y touch-pinch-zoom select-none rounded-sm pt-3 pr-11 pb-8 pl-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
						onKeyDown={(event) => {
							const keys: Record<string, number> = {
								ArrowLeft: index - 1,
								ArrowDown: index - 1,
								ArrowRight: index + 1,
								ArrowUp: index + 1,
								Home: 0,
								End: last,
								Escape: last,
							};
							if (!Object.hasOwn(keys, event.key)) return;
							event.preventDefault();
							setHover(undefined);
							const target = Math.max(0, Math.min(last, keys[event.key]));
							setSelection(
								target === last ? undefined : visible[target].forecast_date,
							);
						}}
						onPointerDown={(event) => {
							if (!event.isPrimary || event.button !== 0) return;
							if (event.pointerType === "mouse") {
								setHover(pick(event));
								return;
							}
							touch.current = {
								id: event.pointerId,
								x: event.clientX,
								y: event.clientY,
							};
							event.currentTarget.setPointerCapture(event.pointerId);
						}}
						onPointerMove={(event) => {
							if (
								event.pointerType === "mouse" ||
								event.pointerId === touch.current?.id
							)
								setHover(pick(event));
						}}
						onPointerUp={(event) => {
							const start = touch.current;
							if (!start || start.id !== event.pointerId) return;
							touch.current = null;
							setHover(undefined);
							// A vertical swipe can reach the edge of the page without
							// triggering pointercancel. Keep the previous date in that case.
							if (
								Math.abs(event.clientY - start.y) >
								Math.abs(event.clientX - start.x) + 10
							)
								return;
							const date = pick(event);
							setSelection(
								date === visible[last].forecast_date ? undefined : date,
							);
						}}
						onPointerLeave={() => setHover(undefined)}
						onPointerCancel={() => {
							touch.current = null;
							setHover(undefined);
						}}
					>
						<div
							ref={plot}
							aria-hidden="true"
							className="relative h-24 text-xs @md:h-28"
						>
							{ticks.map((tick) => (
								<div
									key={tick.value}
									className={cn(
										"absolute w-full border-t border-muted-foreground/40",
										tick.value === 50
											? "border-muted-foreground/70"
											: "border-dashed",
									)}
									style={{ top: `${tick.y}%` }}
								>
									<span className="absolute -right-11 -translate-y-1/2 text-muted-foreground">
										{tick.value}%
									</span>
								</div>
							))}
							<svg
								aria-hidden="true"
								className="absolute size-full overflow-visible text-(--away)"
							>
								<defs>
									<linearGradient
										id={shade}
										x2="0"
										y2="100%"
										gradientUnits="userSpaceOnUse"
									>
										<stop stopColor="currentColor" stopOpacity=".25" />
										<stop
											offset="1"
											stopColor="currentColor"
											stopOpacity=".015"
										/>
									</linearGradient>
								</defs>
								<svg
									aria-hidden="true"
									viewBox="0 0 100 100"
									preserveAspectRatio="none"
									overflow="visible"
								>
									{segments.map((segment) => {
										const line = segment
											.map(({ x, y }) => `${x},${y}`)
											.join(" ");
										return (
											<g key={segment[0].x}>
												<polygon
													points={`${line} ${segment.at(-1)?.x},100 ${segment[0].x},100`}
													fill={`url(#${shade})`}
												/>
												<polyline
													points={line}
													stroke="currentColor"
													strokeWidth="2.5"
													strokeLinejoin="round"
													vectorEffect="non-scaling-stroke"
													fill="none"
												/>
											</g>
										);
									})}
								</svg>
								<line
									x1={`${points[index].x}%`}
									x2={`${points[index].x}%`}
									y2="100%"
									stroke="var(--muted-foreground)"
									strokeDasharray="3 3"
								/>
								{points.map(({ x, y }, i) => (
									<circle
										key={x}
										cx={`${x}%`}
										cy={`${y}%`}
										r={i === index ? 5 : points.length > 20 ? 1.5 : 3.5}
										strokeWidth="2"
										stroke="currentColor"
										fill={i === index ? "currentColor" : "var(--card)"}
									/>
								))}
							</svg>
							{points.map(({ x }, i) => {
								if (all && i !== 0 && i !== last) return null;
								const date = visible[i].forecast_date;
								return (
									<span
										key={date}
										className={cn(
											"absolute top-full mt-3 -translate-x-1/2 whitespace-nowrap",
											index === i ? "font-semibold" : "text-muted-foreground",
										)}
										style={{ left: `${x}%` }}
									>
										{i === 0 || all
											? scheduleLabel(date, false)
											: Number(date.slice(-2))}
									</span>
								);
							})}
						</div>
					</div>
					{segments.length > 1 && (
						<p className="mt-1 text-xs text-muted-foreground">
							Gaps mark days without a forecast.
						</p>
					)}
				</>
			)}
		</section>
	);
}
