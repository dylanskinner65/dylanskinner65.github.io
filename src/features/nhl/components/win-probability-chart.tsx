import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useId, useMemo, useState } from "react";
import { TeamLogo } from "@/features/nhl/components/team-logo";
import {
	isPhoneTimeline,
	probabilityFrame,
	WinProbabilityPlot,
} from "@/features/nhl/components/win-probability-plot";
import type { Game, GameDetail, PlayEvent, Team } from "@/features/nhl/types";
import type { GameView } from "@/features/nhl/utils/links";
import {
	playClock,
	probabilityLabel,
	scoreboardState,
} from "@/features/nhl/utils/plays";
import { shotForPlay } from "@/features/nhl/utils/shots";
import {
	chartForecast,
	forecastPath,
	nearestPlay,
	playChange,
	timeline,
} from "@/features/nhl/utils/timeline";
import { cn } from "@/lib/utils";
import { clamp } from "@/registry/visualization/scale";
import { Scrubber } from "@/registry/visualization/scrubber";
import { SizedCanvas } from "@/registry/visualization/sized-canvas";

interface WinProbabilityChartProps {
	view: GameView;
	gameDetail: GameDetail;
	selectedGame: Game;
	activeIndex: number | null;
	clickedIndex: number | null;
	isGameLive: boolean;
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

/** Text over the drawing. It is HTML so its background fits the words. */
function Note({
	x,
	y,
	className,
	children,
}: {
	x: number;
	y: number;
	className: string;
	children: ReactNode;
}) {
	return (
		<span
			className={cn(
				"pointer-events-none absolute -translate-1/2 whitespace-nowrap text-xs",
				className,
			)}
			style={{ left: x, top: y }}
		>
			{children}
		</span>
	);
}

function GoalButtons({
	goals,
	position,
	onSelectPlay,
}: {
	goals: { index: number }[];
	position: number;
	onSelectPlay: (index: number) => void;
}) {
	if (!goals.length) return null;
	const previous = goals
		.slice()
		.reverse()
		.find((goal) => goal.index < position);
	const next = goals.find((goal) => goal.index > position);
	return (
		<div className="col-span-full flex justify-between gap-1 @lg:col-auto">
			{[previous, next].map((goal, i) => (
				// biome-ignore lint/plugin/no-raw-buttons: a flat border and an outline ring match the other Live NHL controls; Button's outline variant has a shadow and a wider ring.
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
	onHoverPlay,
	onSelectPlay,
}: WinProbabilityChartProps) {
	const shotMap = view === "shots";
	const isTimeline = view === "timeline";
	const { points, periods, goals } = useMemo(() => timeline(detail), [detail]);
	const [focused, setFocused] = useState(false);
	const last = detail.trajectory.length - 1;
	const helpId = useId();

	const index = activeIndex ?? last;
	const current = points[index];
	const curve = useMemo(
		() => forecastPath(points, detail.pregame),
		[points, detail.pregame],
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
	const approximate = points.some(
		({ play }) => play.alignment === "event_count",
	);
	const pregame = detail.pregame?.away_win_probability;
	const name = `${away} and ${home} win probability by play`;
	const hasUpdates = points.some(
		({ play, y, winningGoal }) =>
			!winningGoal && y != null && play.probabilityState === "snapshot",
	);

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
				position={clickedIndex ?? points.length}
				onSelectPlay={onSelectPlay}
			/>
		</div>
	);
	return (
		<section>
			{shotMap && summary}
			<h2 className="border-t pt-3 pb-1 font-serif text-xl italic tracking-tight @lg:pt-4 @lg:text-2xl">
				Win probability
			</h2>
			{isTimeline && (
				<TeamChance team={game.away} side="away" forecast={forecast} />
			)}
			<SizedCanvas
				className={cn(
					"mt-1 mb-4",
					offScale ? "h-58.5 @4xl:h-68" : "h-54.5 @4xl:h-64",
					isTimeline && "@max-lg:my-0",
					isTimeline &&
						(offScale
							? "@max-lg:h-[calc(clamp(172px,25svh,232px)+60px)]"
							: "@max-lg:h-[calc(clamp(172px,25svh,232px)+44px)]"),
				)}
			>
				{(size) => {
					const frame = probabilityFrame(size, isTimeline, offScale);
					const phone = isPhoneTimeline(size.width, isTimeline);
					return (
						<Scrubber
							name={name}
							count={points.length}
							index={index}
							from={clickedIndex ?? last}
							valueText={readout}
							describedBy={helpId}
							size={size}
							nearest={(point) =>
								nearestPlay(
									points,
									point.x - frame.left,
									point.y - frame.top,
									frame.right - frame.left,
									frame.bottom - frame.top,
								)
							}
							preview={onHoverPlay}
							select={onSelectPlay}
							onFocusChange={setFocused}
						>
							<WinProbabilityPlot
								label={name}
								selected={activeIndex === null ? null : current}
								note={
									activeIndex === null
										? !hasUpdates && (
												<Note
													x={(frame.left + frame.right) / 2}
													y={frame.y((pregame ?? 0) > 0.5 ? 75 : 25)}
													className="bg-card px-2 text-muted-foreground"
												>
													{detail.pregame
														? "Pregame estimate only"
														: "No in-game estimates"}
												</Note>
											)
										: !phone && (
												<Note
													// Half of the longest note, clear of both ends.
													x={clamp(
														frame.x(x),
														frame.left + 76,
														frame.right - 76,
													)}
													y={frame.y((y ?? 100) < 50 ? 75 : 25)}
													className={cn(
														"rounded-sm bg-foreground px-2 py-1.5 text-card",
														value && "font-mono",
													)}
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
												</Note>
											)
								}
								{...{
									frame,
									away,
									home,
									periods,
									goals,
									curve,
									offScale,
									phone,
								}}
							/>
						</Scrubber>
					);
				}}
			</SizedCanvas>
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
					{view === "replay"
						? ", or End to jump to the last play."
						: ", End to jump to the last play, and Escape to clear."}
				</span>
			</p>
		</section>
	);
}
