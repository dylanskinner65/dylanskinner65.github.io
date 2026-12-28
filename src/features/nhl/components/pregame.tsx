import { ChevronDown, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import {
	Chances,
	ForecastHistory,
	ModelKey,
	Provenance,
} from "@/features/nhl/components/forecast-history";
import { PregameComparison } from "@/features/nhl/components/scoreboard";
import { TeamLogo } from "@/features/nhl/components/team-logo";
import type { useForecasts } from "@/features/nhl/hooks/use-forecasts";
import type { Game, GameDetail, GameOdds, Team } from "@/features/nhl/types";
import { scheduleLabel } from "@/features/nhl/utils/dates";
import {
	type DailyForecast,
	gameDayEstimate,
	hasFullWindow,
	matchesStart,
	overdueForecast,
	rollingWins,
	type TeamForm,
} from "@/features/nhl/utils/forecasts";
import { isNhlDate, nhlDate } from "@/features/nhl/utils/links";
import { easternStart } from "@/features/nhl/utils/matchup";
import { teamNickname } from "@/features/nhl/utils/teams";
import { cn } from "@/lib/utils";

type Forecasts = ReturnType<typeof useForecasts>;

function Side({
	team,
	form,
	home,
}: {
	team: Team;
	form?: TeamForm;
	home?: boolean;
}) {
	const nickname = teamNickname(team);
	return (
		<div
			className={cn(
				"flex min-w-0 flex-col items-center gap-1 text-center @lg:flex-row @lg:gap-2 @lg:text-left",
				home && "@lg:flex-row-reverse @lg:text-right",
			)}
		>
			<TeamLogo
				team={team}
				className="h-14 w-18 max-w-full scale-125 @lg:h-16 @lg:w-20 @2xl:h-18 @2xl:w-23"
			/>
			<div className="min-w-0">
				<h2
					className={cn(
						"font-serif text-xl leading-tight italic tracking-tight @xs:text-2xl @xl:text-3xl",
						nickname.length >= 10 && "@max-xs:text-lg @xl:text-2xl",
					)}
				>
					<span aria-hidden="true">{nickname}</span>
					<span className="sr-only">{team.name}</span>
				</h2>
				{form && (
					<p className="mt-0.5 font-mono text-xs text-muted-foreground">
						<span className="sr-only">
							Season record, wins, losses and overtime losses{" "}
						</span>
						{form.wins}–{form.losses}–{form.ot_losses}
					</p>
				)}
			</div>
		</div>
	);
}

function Recent({ team }: { team?: TeamForm }) {
	if (!Array.isArray(team?.last_five) || !team.last_five.length) return "—";
	return (
		<div className="flex gap-0.5 @xs:gap-1">
			{team.last_five.slice(-5).map((result, i) => (
				<span
					// biome-ignore lint/suspicious/noArrayIndexKey: Results occupy fixed chronological slots.
					key={i}
					className={cn(
						"inline-grid h-6 w-4 place-items-center rounded-sm text-xs font-semibold @xs:w-5",
						result === "W"
							? "bg-success/15 text-[color:color-mix(in_srgb,var(--success)_55%,var(--foreground))]"
							: "bg-muted text-muted-foreground",
					)}
				>
					{result}
				</span>
			))}
		</div>
	);
}

function differential(team?: TeamForm) {
	const diff = team?.rolling_goal_diff;
	return diff != null && Number.isFinite(diff)
		? `${diff > 0 ? "+" : ""}${diff.toFixed(1)}`
		: "—";
}

function Form({ snapshot }: { snapshot: DailyForecast["feature_snapshot"] }) {
	const { away, home } = snapshot ?? {};
	if (!away && !home) return null;
	const full = hasFullWindow(away) && hasFullWindow(home);
	const through = away?.as_of ?? home?.as_of;
	return (
		<section className="mt-5 border-t pt-4">
			<div className="flex items-center justify-between gap-2">
				<h2 className="font-serif text-xl italic tracking-tight @md:text-2xl">
					Recent team stats
				</h2>
				{through &&
					isNhlDate(through) &&
					(!home || !away || home.as_of === away.as_of) && (
						<span className="text-xs text-muted-foreground">
							Through {scheduleLabel(through, false)}
						</span>
					)}
			</div>
			<table className="mt-2 w-full table-fixed text-xs font-medium tabular-nums @xs:text-sm">
				<thead className="sr-only">
					<tr>
						<th>Away</th>
						<th>Statistic</th>
						<th>Home</th>
					</tr>
				</thead>
				<tbody className="[&_th]:font-normal [&_th]:text-muted-foreground [&_td:last-child]:text-right">
					<tr>
						<td>
							<Recent team={away} />
						</td>
						<th>
							{away?.last_five?.length === 5 && home?.last_five?.length === 5
								? "Last 5"
								: "Recent"}
							<span className="sr-only">, oldest to newest</span>
						</th>
						<td>
							<div className="flex justify-end">
								<Recent team={home} />
							</div>
						</td>
					</tr>
					<tr className="[&>*]:pt-2.5">
						<td>{rollingWins(away, full)}</td>
						<th>
							<span className="block -mx-6">
								{full ? "Wins in last 10" : "Rolling win rate"}
							</span>
						</th>
						<td>{rollingWins(home, full)}</td>
					</tr>
					<tr className="[&>*]:pt-2.5">
						<td>{differential(away)}</td>
						<th>
							<span className="block -mx-6">Goal diff. / game</span>
						</th>
						<td>{differential(home)}</td>
					</tr>
				</tbody>
			</table>
			{!full && (
				<p className="mt-3 text-xs leading-relaxed text-muted-foreground">
					Records and recent results cover this season. Win rate and goal
					difference use up to 10 games and may include last season.
				</p>
			)}
		</section>
	);
}

export function Pregame({
	game,
	day,
	detail,
	odds,
	forecasts,
}: {
	game: Game;
	day: string;
	detail: GameDetail;
	odds: GameOdds | null;
	forecasts: Forecasts;
}) {
	const rows = forecasts.data;
	const latest = rows?.at(-1);
	const snapshot = latest?.feature_snapshot;
	const today = nhlDate();
	const gameDay = day === today;
	const estimate = gameDay
		? gameDayEstimate(detail, game.start_time, latest)
		: undefined;
	const daily =
		latest?.forecast_date === day && matchesStart(latest, game.start_time)
			? latest
			: undefined;
	return (
		<Card
			size="flush"
			className="@container -mx-2 p-4 sm:mx-0 @[36rem]/detail:p-6 @[44rem]/detail:p-7"
		>
			<div className="flex flex-wrap items-center justify-between gap-1.5 text-xs @md:text-sm">
				<time className="font-medium" dateTime={day}>
					{scheduleLabel(day)}
				</time>
				<span className="text-muted-foreground">{game.venue}</span>
			</div>
			<div className="mt-4 mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-1 @md:mt-5 @md:mb-4">
				<Side team={game.away} form={snapshot?.away} />
				<div className="text-center">
					<time
						dateTime={game.start_time}
						className="block text-base font-semibold @md:text-xl"
					>
						{easternStart(game)}
					</time>
					<span className="text-xs text-muted-foreground @md:text-sm">
						Eastern
					</span>
				</div>
				<Side home team={game.home} form={snapshot?.home} />
			</div>
			{rows?.length ? (
				<ForecastHistory rows={rows} game={game} estimate={estimate} />
			) : (
				estimate && (
					<>
						<Chances
							game={game}
							model={estimate}
							label={
								estimate.prediction_stage === "closing"
									? "Closing estimate"
									: "Pregame estimate"
							}
						/>
						<Provenance model={estimate} className="mt-2" />
						<ModelKey rows={[]} estimate={estimate} />
					</>
				)
			)}
			{latest &&
				overdueForecast(latest.forecast_date) &&
				!forecasts.isError && (
					<p className="mt-2 text-xs text-muted-foreground">
						Today’s daily forecast is unavailable.
					</p>
				)}
			{(!latest || forecasts.isError) && (
				<p
					role="status"
					className="mt-3 text-center text-sm text-muted-foreground"
				>
					{forecasts.isLoading
						? "Loading forecast…"
						: latest
							? "Couldn’t update forecasts. Showing saved history."
							: forecasts.isError || rows == null
								? "Daily forecasts unavailable."
								: "No daily forecast yet."}
				</p>
			)}
			{gameDay ? (
				<div className="mt-5 border-t pt-4">
					<PregameComparison
						game={game}
						odds={odds}
						model={estimate ?? daily}
					/>
				</div>
			) : (
				<div className="mt-5 flex flex-col gap-1 border-t pt-4 text-xs text-muted-foreground @md:flex-row @md:items-center @md:justify-between @md:text-sm">
					<span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
						<Clock aria-hidden="true" className="size-4" />
						Betting lines
					</span>
					<span>
						{day > today
							? `Checked on game day · ${scheduleLabel(day, false)}`
							: "Market odds unavailable."}
					</span>
				</div>
			)}
			{snapshot && <Form snapshot={snapshot} />}
			{estimate && !estimate.prediction_source && (
				<p className="mt-3 text-xs text-muted-foreground">
					The source of the pregame estimate is unverified.
				</p>
			)}
		</Card>
	);
}

export function ArchivedForecasts({
	game,
	forecasts,
}: {
	game: Game;
	forecasts: Forecasts;
}) {
	const rows = forecasts.data;
	if (!rows?.length) return null;
	return (
		<details className="group border-t">
			<summary className="flex min-h-11 w-fit cursor-pointer items-center gap-1 text-sm font-medium hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">
				Pregame forecast history
				<ChevronDown
					aria-hidden="true"
					className="size-4 group-open:rotate-180"
				/>
			</summary>
			<Card size="flush" className="@container mb-4 p-4 @[36rem]/detail:p-6">
				<div className="mb-2 flex justify-between text-sm font-medium">
					<span>{game.away.abbrev}</span>
					<span>{game.home.abbrev}</span>
				</div>
				<ForecastHistory game={game} rows={rows} archived />
			</Card>
		</details>
	);
}
