import { TeamLogo } from "@/features/nhl/components/team-logo";
import type {
	Game,
	GameDetail,
	GameOdds,
	Prediction,
	Team,
} from "@/features/nhl/types";
import type { DailyForecast } from "@/features/nhl/utils/forecasts";
import {
	formatAmericanOdds,
	scoreboardState,
	startTime,
} from "@/features/nhl/utils/plays";
import { teamNickname } from "@/features/nhl/utils/teams";
import { cn } from "@/lib/utils";

function percentage(value: number) {
	return `${(value * 100).toFixed(1)}%`;
}

function TeamLine({
	team,
	side,
	chance,
	pregame,
	score,
}: {
	team: Team;
	side: "away" | "home";
	chance?: number;
	pregame: boolean;
	score?: number;
}) {
	const nickname = teamNickname(team);
	return (
		<div
			className={cn(
				"flex min-w-0 flex-col items-center gap-1 text-center @lg:flex-row @lg:gap-3 @lg:text-left",
				side === "home" && "@lg:flex-row-reverse @lg:text-right",
				score != null &&
					(side === "away" ? "@max-lg:flex-row" : "@max-lg:flex-row-reverse"),
			)}
		>
			<TeamLogo
				team={team}
				className={cn(
					"h-12 w-19 max-w-full @lg:w-16 @2xl:h-16 @2xl:w-20 @4xl:h-18 @4xl:w-26",
					score != null && "@max-lg:h-11 @max-lg:w-12 @xs:@max-lg:w-16",
				)}
			/>
			<div className={cn("min-w-0", score != null && "@max-lg:hidden")}>
				<h2 className="font-sans text-sm font-medium tracking-tight @lg:font-serif @lg:text-xl @lg:font-normal @lg:italic @2xl:text-2xl @4xl:text-3xl">
					<span className="@4xl:hidden" aria-hidden="true">
						{nickname.length > 10 ? team.abbrev : nickname}
					</span>
					<span className="sr-only @4xl:not-sr-only">{team.name}</span>
				</h2>
				<p
					className="font-mono text-base font-medium tabular-nums @lg:text-lg"
					style={{ color: `var(--${side})` }}
				>
					<span className="sr-only">
						{pregame ? "Pregame win probability " : "Win probability "}
					</span>
					{chance == null ? "—" : percentage(chance)}
				</p>
			</div>
			{score != null && (
				<h2 className="flex-1 font-mono text-3xl font-semibold leading-none tabular-nums @lg:hidden">
					<span className="sr-only">{team.name} </span>
					{score}
				</h2>
			)}
		</div>
	);
}

interface ScoreboardProps {
	gameDetail: GameDetail;
	selectedGame: Game;
	activeIndex: number | null;
	isGameLive: boolean;
	compact: boolean;
}

export function Scoreboard({
	gameDetail,
	selectedGame: game,
	activeIndex,
	isGameLive,
	compact,
}: ScoreboardProps) {
	const state = scoreboardState(game, gameDetail, activeIndex, isGameLive);
	const { prediction, pregame, upcoming } = state;
	return (
		<section
			aria-label="Scoreboard"
			className={cn("py-4 @lg:py-6", compact && "@max-lg:py-2")}
		>
			<div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center @lg:gap-3">
				<TeamLine
					team={game.away}
					side="away"
					pregame={pregame}
					chance={prediction?.away_win_probability}
					score={compact ? state.away : undefined}
				/>
				<div
					className={cn(
						"text-center @lg:flex @lg:min-h-21 @lg:w-32 @lg:flex-col @lg:justify-center",
						compact ? "w-24" : isGameLive || upcoming ? "w-28" : "w-20",
					)}
				>
					{upcoming ? (
						<>
							<p className="text-xs text-muted-foreground">Starts at</p>
							<time
								dateTime={game.start_time}
								className="font-mono text-sm @lg:text-base"
							>
								{startTime(game)}
							</time>
						</>
					) : (
						<>
							<div
								className={cn(
									"flex items-center justify-center gap-1 font-mono text-3xl leading-tight tracking-tight tabular-nums @lg:gap-3 @lg:text-4xl @lg:leading-tight",
									compact && "@max-lg:hidden",
								)}
							>
								<span>
									<span className="sr-only">{game.away.abbrev} </span>
									{state.away}
								</span>
								<span className="h-0.5 w-4 shrink-0 bg-muted-foreground/50" />
								<span>
									<span className="sr-only">{game.home.abbrev} </span>
									{state.home}
								</span>
							</div>
							<p
								className={cn(
									"mt-1 min-h-8 text-xs text-muted-foreground",
									compact && "@max-lg:mt-0 @max-lg:min-h-0",
								)}
							>
								{(state.live || state.remaining) && (
									<span className="flex items-center justify-center gap-1 font-medium text-foreground">
										{state.live && (
											<span
												aria-hidden="true"
												className="size-1.5 shrink-0 rounded-full bg-success"
											/>
										)}
										{state.live
											? state.remaining
												? "Live · Time left"
												: "Live"
											: "Time left"}
									</span>
								)}
								<span
									className={cn(
										state.clock.includes("·") && "font-mono",
										compact &&
											"@max-lg:text-sm @max-lg:font-medium @max-lg:text-foreground",
									)}
								>
									{state.clock}
								</span>
							</p>
						</>
					)}
				</div>
				<TeamLine
					team={game.home}
					side="home"
					pregame={pregame}
					chance={prediction?.home_win_probability}
					score={compact ? state.home : undefined}
				/>
			</div>
			<p
				className={cn(
					"mt-2 text-center text-xs text-muted-foreground",
					compact && "@max-lg:hidden",
				)}
			>
				{prediction
					? pregame
						? "Pregame win probability"
						: state.label
					: pregame
						? "Pregame estimate unavailable"
						: "No estimate for this play"}
			</p>
		</section>
	);
}

export function PregameComparison({
	game,
	detail,
	odds,
	daily,
	estimate,
}: {
	game: Game;
	detail: GameDetail;
	odds: GameOdds | null;
	daily?: DailyForecast;
	estimate?: Prediction;
}) {
	const model =
		estimate ??
		daily ??
		(odds?.is_closing && detail.closing?.prediction_source === "live"
			? detail.closing
			: detail.pregame);
	const closing =
		model &&
		"prediction_stage" in model &&
		model.prediction_stage === "closing";
	// Divide each implied probability by their sum to remove the bookmaker's margin.
	const away = odds
		? odds.home_moneyline / (odds.home_moneyline + odds.away_moneyline)
		: null;
	return (
		<div className="group-open:py-4">
			<div className="flex flex-wrap items-center justify-between gap-1">
				<h2 className="font-serif text-xl italic tracking-tight @md:text-2xl">
					Model vs. market
				</h2>
				{odds && (
					<span className="text-xs text-muted-foreground">
						{odds.bookmaker}
					</span>
				)}
			</div>
			<table className="mt-2 w-full table-fixed text-xs tabular-nums @sm:text-sm">
				<thead className="sr-only">
					<tr>
						<th>{game.away.abbrev}</th>
						<th>Source</th>
						<th>{game.home.abbrev}</th>
					</tr>
				</thead>
				<tbody className="font-medium">
					<tr>
						<td>
							{game.away.abbrev}{" "}
							{model ? percentage(model.away_win_probability) : "—"}
						</td>
						<th className="w-2/5 font-normal text-muted-foreground">
							{closing
								? "Closing model"
								: daily && !estimate
									? "Game-day model"
									: "Pregame model"}
						</th>
						<td className="text-right">
							{model ? percentage(model.home_win_probability) : "—"}{" "}
							{game.home.abbrev}
						</td>
					</tr>
					<tr>
						<td className="pt-2">{away == null ? "—" : percentage(away)}</td>
						<th className="pt-2 font-normal text-muted-foreground">Market</th>
						<td className="pt-2 text-right">
							{away == null ? "—" : percentage(1 - away)}
						</td>
					</tr>
				</tbody>
			</table>
			<p className="mt-2 text-xs leading-relaxed text-muted-foreground">
				{odds ? (
					<>
						{odds.is_closing ? "Closing" : "Opening"} line · {game.away.abbrev}{" "}
						{formatAmericanOdds(odds.away_moneyline)} · {game.home.abbrev}{" "}
						{formatAmericanOdds(odds.home_moneyline)}
						{odds.over_under != null && ` · O/U ${odds.over_under}`}
						<br />
						Market probabilities exclude the bookmaker’s margin.
						{odds.is_placeholder == null && " Historical odds are unverified."}
					</>
				) : (
					"Market odds unavailable."
				)}
			</p>
		</div>
	);
}
