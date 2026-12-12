import { ChevronLeft, ChevronRight } from "lucide-react";
import { type PointerEvent, useId, useMemo, useRef, useState } from "react";
import { TeamLogo } from "@/features/nhl/components/team-logo";
import type { Game, GameDetail, PlayEvent, Team } from "@/features/nhl/types";
import type { GameView } from "@/features/nhl/utils/links";
import {
	playClock,
	probabilityLabel,
	scoreboardState,
} from "@/features/nhl/utils/plays";
import { nextGoal } from "@/features/nhl/utils/replay";
import { shotForPlay } from "@/features/nhl/utils/shots";
import {
	chartForecast,
	forecastPath,
	goalOffset,
	nearestPlay,
	playChange,
	timeline,
} from "@/features/nhl/utils/timeline";
import { cn } from "@/lib/utils";

interface WinProbabilityChartProps {
	view: GameView;
	gameDetail: GameDetail;
	selectedGame: Game;
	activeIndex: number | null;
	clickedIndex: number | null;
	isGameLive: boolean;
	hideFuture: boolean;
	onToggleFuture: () => void;
	onHoverPlay: (index: number | null) => void;
	onSelectPlay: (index: number) => void;
}

function playTitle(play: PlayEvent, game: Game) {
	const team = play.owner ? game[play.owner].abbrev : "";
	if (play.event_type === "GOAL")
		return play.scorerName ? `${play.scorerName} scores` : `${team} goal`;
	const name = play.event_type.toLowerCase().replaceAll("-", " ");
	return team ? `${team} · ${name}` : name[0].toUpperCase() + name.slice(1);
}

function TeamChance({
	team,
	side,
	forecast,
}: {
	team: Team;
	side: "away" | "home";
	forecast: ReturnType<typeof chartForecast>;
}) {
	return (
		<p
			className={cn(
				"flex min-h-10 items-center gap-2 @lg:hidden",
				side === "home" && "mb-2",
			)}
		>
			<TeamLogo team={team} className="size-10" />
			<span className="font-semibold">{team.abbrev}</span>
			<span
				className="mr-auto h-1 w-6 rounded-full"
				style={{ backgroundColor: `var(--${side})` }}
			/>
			{forecast.pregame && forecast[side] && (
				<span className="text-xs font-medium text-muted-foreground">
					Pregame
				</span>
			)}
			<span className="sr-only">
				{forecast[side] ? "Win probability " : forecast.label}
			</span>
			<strong
				className={
					forecast[side]
						? "text-3xl font-bold leading-none tracking-tight tabular-nums"
						: "text-lg font-medium text-muted-foreground"
				}
				style={forecast[side] ? { color: `var(--${side})` } : undefined}
			>
				{forecast[side] ?? "—"}
			</strong>
		</p>
	);
}

function Axes({
	away,
	home,
	periods,
	offScale,
	mirrored,
}: {
	away: string;
	home: string;
	periods: ReturnType<typeof timeline>["periods"];
	offScale: boolean;
	mirrored: boolean;
}) {
	return (
		<>
			{[100, 75, 50, 25, 0].map((tick) => (
				<div
					key={tick}
					className={cn(
						"absolute w-full border-t",
						tick === 50
							? "border-foreground/70"
							: "border-dotted border-muted-foreground/60",
					)}
					style={{ top: `${100 - tick}%` }}
				>
					<span
						className={cn(
							"absolute right-full mr-2 -translate-y-1/2 text-right font-mono",
							mirrored && "@max-lg:hidden",
						)}
					>
						{tick === 100 || tick === 0 ? (
							<span
								className="block font-sans font-semibold"
								style={{ color: tick ? "var(--away)" : "var(--home)" }}
							>
								{tick ? away : home}
							</span>
						) : (
							`${tick}%`
						)}
					</span>
					{mirrored && tick % 50 === 0 && (
						<span
							className={cn(
								"absolute left-full ml-2 w-8 -translate-y-1/2 text-right text-foreground/80 tabular-nums @lg:hidden",
								tick === 50 && "font-semibold text-foreground",
							)}
						>
							{tick === 50 ? "50%" : "100%"}
						</span>
					)}
				</div>
			))}
			{periods.map(({ start, width, label }, i) => (
				<div
					key={label}
					className={cn(
						"absolute inset-y-0 text-center",
						i > 0 && "border-l border-dashed border-muted-foreground/70",
					)}
					style={{ left: `${start}%`, width: `${width}%` }}
				>
					<span
						className={cn(
							"absolute inset-x-0 top-full whitespace-nowrap font-medium text-foreground",
							offScale ? "mt-7" : "mt-2",
						)}
					>
						{i < 3 ? (
							<>
								{["1st", "2nd", "3rd"][i]}
								<span
									className={
										periods.length > 5 ? "hidden" : "hidden @md:inline"
									}
								>
									{" "}
									period
								</span>
							</>
						) : (
							label
						)}
					</span>
				</div>
			))}
		</>
	);
}

function StepLine({
	curve,
}: {
	curve: NonNullable<ReturnType<typeof forecastPath>>;
}) {
	const id = useId();
	return (
		<svg
			aria-hidden="true"
			className="absolute inset-0 size-full overflow-visible"
			viewBox="0 0 100 100"
			preserveAspectRatio="none"
		>
			{(["away", "home"] as const).map((side) => (
				<g key={side} style={{ color: `var(--${side})` }}>
					<clipPath id={id + side}>
						<rect
							x="-1"
							width="102"
							y={side === "away" ? -2 : 50}
							height="52"
						/>
					</clipPath>
					<g clipPath={`url(#${id + side})`}>
						<path d={curve.area} fill="currentColor" fillOpacity=".18" />
						<path
							d={curve.path}
							fill="none"
							stroke="currentColor"
							strokeWidth="3"
							strokeLinejoin="round"
							strokeLinecap="round"
							vectorEffect="non-scaling-stroke"
						/>
					</g>
				</g>
			))}
		</svg>
	);
}

function GoalButtons({
	goals,
	position,
	revealThrough,
	onSelectPlay,
}: {
	goals: { index: number }[];
	position: number;
	revealThrough: number | null;
	onSelectPlay: (index: number) => void;
}) {
	if (!goals.length && revealThrough === null) return null;
	const previous = goals
		.slice()
		.reverse()
		.find((goal) => goal.index < position);
	// In hidden mode the control is always present. If there are no more
	// goals, clicking advances to the last play instead of giving away the result.
	const next =
		goals.find((goal) => goal.index > position) ??
		(revealThrough !== null && position < revealThrough
			? { index: revealThrough }
			: undefined);
	return (
		<div className="col-span-full flex justify-between gap-1 @lg:col-auto">
			{[previous, next].map((goal, i) => (
				<button
					key={i === 0 ? "previous" : "next"}
					type="button"
					aria-label={i === 0 ? "Previous goal" : "Next goal"}
					aria-disabled={!goal}
					onClick={() => goal && onSelectPlay(goal.index)}
					className="flex size-11 w-auto min-w-11 items-center justify-center gap-1 rounded-md border px-2 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-disabled:opacity-50 aria-disabled:hover:bg-transparent @lg:w-11"
				>
					{i === 0 && <ChevronLeft className="size-4" />}
					<span className="@lg:hidden">
						{i === 0 ? "Previous" : "Next goal"}
					</span>
					{i === 1 && <ChevronRight className="size-4" />}
				</button>
			))}
		</div>
	);
}

export function WinProbabilityChart({
	view,
	gameDetail: detail,
	selectedGame: game,
	activeIndex,
	clickedIndex,
	isGameLive,
	hideFuture,
	onToggleFuture,
	onHoverPlay,
	onSelectPlay,
}: WinProbabilityChartProps) {
	const shotMap = view === "shots";
	const isTimeline = view === "timeline";
	const through = hideFuture ? clickedIndex : null;
	const { points, periods, goals } = useMemo(
		() => timeline(detail, through),
		[detail, through],
	);
	const [focused, setFocused] = useState(false);
	const last = detail.trajectory.length - 1;
	const plot = useRef<HTMLDivElement>(null);
	const drag = useRef<{ id: number; x: number; y: number } | null>(null);
	const helpId = useId();

	const index = activeIndex ?? last;
	const current = points[index];
	const visible = hideFuture ? points.slice(0, index + 1) : points;
	const curve = useMemo(
		() => forecastPath(visible, detail.pregame),
		[visible, detail.pregame],
	);
	const away = game.away.abbrev;
	const home = game.home.abbrev;
	if (!current)
		return (
			<p className="border-t py-4 text-sm text-muted-foreground">
				{isGameLive
					? "Waiting for the first play."
					: "Play-by-play unavailable for this game."}
			</p>
		);

	const { play, x, y } = current;
	const state = scoreboardState(game, detail, activeIndex, isGameLive);
	const clock = playClock(play, true);
	const score = `${away} ${state.away} – ${home} ${state.home}`;
	const final = state.final;
	const overview = final && activeIndex === null;
	const forecast = chartForecast(state, activeIndex !== null);
	const value = final ? null : forecast.away;
	const change = final ? null : playChange(play, detail.trajectory[index - 1]);
	const shot =
		shotMap && activeIndex !== null ? shotForPlay(game, play, index) : null;
	const title =
		shot && shot.outcome !== "Goal"
			? `${play.shooterName ?? "Unknown shooter"} · ${shot.outcome}`
			: overview
				? score
				: playTitle(play, game);
	const shotInfo =
		shot &&
		[
			shot.side && game[shot.side].abbrev,
			play.shotType,
			shot.distance !== null && `${shot.distance} ft`,
			shot.outcome === "Blocked" &&
				play.shootingTeamId != null &&
				play.shootingTeamId === play.blockingTeamId &&
				"Blocked by teammate",
			!shot.point && "Location unavailable",
		]
			.filter(Boolean)
			.join(" · ");
	const chances = forecast.away
		? `${forecast.label}. Win probability: ${away} ${forecast.away}, ${home} ${forecast.home}`
		: forecast.label;
	const readout = `Play ${index + 1}. ${clock}, ${score}, ${play.description}. ${shotInfo ? `${shotInfo}. ` : ""}${overview ? "Final. " : ""}${chances}${change ? `. ${away} change of ${change.delta.toFixed(1)} percentage points` : ""}`;
	const offScale = goals.some((goal) => goal.y == null);
	const markerTop = (y: number | null) =>
		y == null ? `calc(100% + ${goalOffset}px)` : `${y}%`;
	const approximate = points.some(
		({ play }) => play.alignment === "event_count",
	);
	const hasUpdates = visible.some(
		({ play, y, winningGoal }) =>
			!winningGoal && y != null && play.probabilityState === "snapshot",
	);

	function pick(event: PointerEvent<HTMLDivElement>) {
		if (!plot.current) return index;
		const rect = plot.current.getBoundingClientRect();
		return nearestPlay(
			points,
			event.clientX - rect.left,
			event.clientY - rect.top,
			rect.width,
			rect.height,
		);
	}

	const summary = (
		<div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-3 border-t py-3 @lg:grid-cols-[1fr_auto_auto] @lg:gap-3 @lg:py-4">
			<div
				className={
					shotMap
						? "min-h-20 @sm:min-h-16 @xl:min-h-12"
						: "@max-lg:flex @max-lg:min-h-10 @max-lg:flex-col @max-lg:justify-center"
				}
			>
				<p className="text-sm font-medium text-balance @lg:text-base">
					{isTimeline && overview ? (
						<>
							<span className="@lg:hidden">
								Tap or drag the chart to see each play
							</span>
							<span className="hidden @lg:inline">{title}</span>
						</>
					) : (
						title
					)}
				</p>
				{isTimeline && !(forecast.pregame && forecast.away) && (
					<p className="mt-0.5 text-xs text-muted-foreground @lg:hidden">
						{final && !overview ? clock : forecast.label}
					</p>
				)}
				<p
					className={cn(
						"mt-0.5 text-xs text-muted-foreground",
						isTimeline && "@max-lg:hidden",
					)}
				>
					{activeIndex !== null ? (
						<>
							{clock}
							{shotInfo ? (
								` · ${shotInfo}`
							) : (
								<span className="hidden @sm:inline"> · {score}</span>
							)}
						</>
					) : final ? (
						"Select a play to explore the game"
					) : (
						score
					)}
				</p>
			</div>
			<div
				className={cn("text-right", isTimeline && !change && "@max-lg:hidden")}
			>
				<p
					className="text-sm font-medium @lg:text-base"
					style={{ color: "var(--away)" }}
				>
					{!final &&
						(change ? (
							<span className="font-mono">
								{change.delta > 0 ? "+" : ""}
								{change.delta.toFixed(1)} pp
							</span>
						) : value ? (
							<>
								{away} <span className="font-mono">{value}</span>
							</>
						) : (
							"—"
						))}
				</p>
				<p className="text-xs text-muted-foreground">
					{final
						? "Final"
						: change
							? `${away} win chance`
							: probabilityLabel(play, true)}
				</p>
			</div>
			<GoalButtons
				goals={goals}
				revealThrough={
					through === null ? null : nextGoal(detail.trajectory, through)
				}
				position={clickedIndex ?? points.length}
				onSelectPlay={onSelectPlay}
			/>
		</div>
	);
	return (
		<section>
			{shotMap && summary}
			<div
				className={cn(
					"flex items-center justify-between gap-1 border-t pt-2",
					isTimeline && "@max-lg:pt-0",
				)}
			>
				<h2 className="font-serif text-xl italic @lg:text-2xl">
					Win probability
				</h2>
				<button
					type="button"
					role="switch"
					aria-checked={hideFuture}
					onClick={onToggleFuture}
					className="group flex min-h-11 items-center gap-1.5 rounded-md text-xs text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring @sm:px-2"
				>
					<span className="w-7 rounded-full bg-muted-foreground p-[3px] group-aria-checked:bg-primary">
						<span className="block size-2.5 rounded-full bg-card group-aria-checked:translate-x-3" />
					</span>
					<span>
						Hide future<span className="hidden @sm:inline"> plays</span>
					</span>
				</button>
			</div>
			{isTimeline && (
				<TeamChance team={game.away} side="away" forecast={forecast} />
			)}
			{/* Only the paths scale. Axis text, targets and the cursor stay in CSS pixels. */}
			<div
				role="slider"
				tabIndex={0}
				aria-label={`${away} and ${home} win probability by play`}
				aria-valuemin={1}
				aria-valuemax={points.length}
				onFocus={() => setFocused(true)}
				onBlur={() => setFocused(false)}
				aria-valuenow={index + 1}
				aria-valuetext={readout}
				aria-describedby={helpId}
				className={cn(
					"relative mt-1 mb-4 cursor-crosshair touch-pan-y select-none rounded-sm pt-[18px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
					isTimeline && "@max-lg:my-0 @max-lg:pt-3",
					offScale ? "pb-13" : "pb-9",
					isTimeline && (offScale ? "@max-lg:pb-12" : "@max-lg:pb-8"),
				)}
				onKeyDown={(event) => {
					if (event.key === "Escape") {
						drag.current = null;
						return;
					}
					const pinned = clickedIndex ?? last;
					const keys: Record<string, number> = {
						ArrowLeft: pinned - 1,
						ArrowDown: pinned - 1,
						ArrowRight: pinned + 1,
						ArrowUp: pinned + 1,
						Home: 0,
						End: through ?? last,
					};
					const target = keys[event.key];
					if (typeof target !== "number") return;
					event.preventDefault();
					onSelectPlay(Math.max(0, Math.min(last, target)));
				}}
				onPointerDown={(event) => {
					if (!event.isPrimary || event.button !== 0) return;
					drag.current = {
						id: event.pointerId,
						x: event.clientX,
						y: event.clientY,
					};
					event.currentTarget.setPointerCapture(event.pointerId);
					if (event.pointerType === "mouse") onHoverPlay(pick(event));
				}}
				onPointerMove={(event) => {
					if (
						!event.isPrimary ||
						(!drag.current && event.pointerType !== "mouse")
					)
						return;
					onHoverPlay(pick(event));
				}}
				onPointerUp={(event) => {
					const start = drag.current;
					if (!start || start.id !== event.pointerId) return;
					drag.current = null;
					if (
						event.pointerType === "touch" &&
						Math.abs(event.clientY - start.y) >
							Math.abs(event.clientX - start.x) + 10
					)
						onHoverPlay(null);
					else onSelectPlay(pick(event));
				}}
				onPointerCancel={() => {
					drag.current = null;
					onHoverPlay(null);
				}}
				onPointerLeave={() => {
					if (!drag.current) onHoverPlay(null);
				}}
			>
				<div
					ref={plot}
					aria-hidden="true"
					className={cn(
						"pointer-events-none relative mr-2.5 ml-10 h-[164px] text-xs text-muted-foreground @4xl:h-[202px]",
						isTimeline
							? "@max-lg:mr-10 @max-lg:ml-1 @max-lg:h-[clamp(172px,25svh,232px)] @lg:mr-3.5 @lg:ml-13"
							: "@md:mr-3.5 @md:ml-13",
					)}
				>
					<Axes
						away={away}
						home={home}
						periods={periods}
						offScale={offScale}
						mirrored={isTimeline}
					/>
					{curve && <StepLine curve={curve} />}
					{!hasUpdates && activeIndex === null && (
						<span
							className="absolute left-1/2 -translate-1/2 bg-card px-2 whitespace-nowrap"
							style={{
								top:
									(detail.pregame?.away_win_probability ?? 0) > 0.5
										? "75%"
										: "25%",
							}}
						>
							{detail.pregame
								? "Pregame estimate only"
								: "No in-game estimates"}
						</span>
					)}
					{goals.map((goal) =>
						hideFuture && goal.index > index ? null : (
							<span
								key={goal.play.eventId}
								className={cn(
									"absolute size-3 -translate-1/2 border-2 border-card",
									goal.winningGoal ? "rotate-45" : "rounded-full",
								)}
								style={{
									left: `${goal.x}%`,
									top: markerTop(goal.y),
									backgroundColor: goal.play.owner
										? `var(--${goal.play.owner})`
										: "var(--foreground)",
								}}
							/>
						),
					)}
					{activeIndex !== null && (
						<>
							<span
								className="absolute -inset-y-1 border-l-2 border-dashed border-primary"
								style={{ left: `${x}%` }}
							/>
							{(y != null || play.event_type === "GOAL") && (
								<span
									className="absolute size-5 -translate-1/2 rounded-full border-2 border-primary bg-card p-0.5"
									style={{ left: `${x}%`, top: markerTop(y) }}
								>
									<span
										className={cn(
											"block size-full bg-primary",
											current.winningGoal
												? "rotate-45 scale-75"
												: "rounded-full",
										)}
										style={{
											backgroundColor:
												play.event_type === "GOAL" && play.owner
													? `var(--${play.owner})`
													: undefined,
										}}
									/>
								</span>
							)}
							<span
								className={cn(
									"absolute -translate-1/2 rounded-sm bg-foreground px-2 py-1.5 whitespace-nowrap text-card",
									isTimeline && "@max-lg:hidden",
									value && "font-mono",
								)}
								style={{
									left: `clamp(4.75rem,${x}%,100% - 4.75rem)`,
									top: (y ?? 100) < 50 ? "75%" : "25%",
								}}
							>
								{final ? (
									"Final"
								) : value ? (
									<>
										<span className="font-sans">{away}</span>{" "}
										{change && `${change.from.toFixed(1)} → `}
										{value}
									</>
								) : (
									"No estimate"
								)}
							</span>
						</>
					)}
				</div>
			</div>
			{isTimeline && (
				<>
					<TeamChance team={game.home} side="home" forecast={forecast} />
					{summary}
				</>
			)}
			<div role="status" className="sr-only">
				{!focused && activeIndex !== null && clickedIndex === activeIndex
					? readout
					: ""}
			</div>
			<p
				id={helpId}
				className="pb-3 text-xs leading-relaxed text-muted-foreground"
			>
				<span className={isTimeline ? "@max-lg:hidden" : undefined}>
					{away} win chance.{" "}
				</span>
				{isTimeline && (
					<span className="sr-only">
						Above 50% favors {away}. Below favors {home}.{" "}
					</span>
				)}
				{goals.length > 0 && "Dots mark goals. "}
				{offScale && "Goals below the chart have no estimate. "}
				{goals.some((goal) => goal.winningGoal) &&
					"The diamond marks the winning goal. "}
				{periods.some((p) => p.label === "SO") &&
					"Shootout attempts appear in order. "}
				{approximate &&
					"Updates matched by play count have approximate timing. "}
				<span className="sr-only">
					Use arrow keys to move by play, Home to jump to the start
					{hideFuture
						? ", or End to return to the selected play."
						: view === "replay"
							? ", or End to jump to the last play."
							: ", End to jump to the last play, and Escape to clear."}
				</span>
			</p>
		</section>
	);
}
