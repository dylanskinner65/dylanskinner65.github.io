import { StatRow } from "@/features/nhl/components/stat-row";
import type { Game, GameDetail } from "@/features/nhl/types";
import { isLiveStatus } from "@/features/nhl/utils/links";
import {
	getAggregatedStats,
	scoreboardState,
} from "@/features/nhl/utils/plays";

interface TeamStatsProps {
	gameDetail: GameDetail;
	selectedGame: Game;
	activeIndex: number | null;
}

const rows = [
	["goals", "Goals"],
	["shots", "Shots on goal"],
	["blocked", "Blocked shots"],
	["faceoffs", "Faceoffs won"],
	["hits", "Hits"],
	["takeaways", "Takeaways"],
	["giveaways", "Giveaways"],
	["penalties", "Penalties"],
	["missed", "Missed shots"],
] as const;

export function TeamStats({
	gameDetail,
	selectedGame,
	activeIndex,
}: TeamStatsProps) {
	const stats = getAggregatedStats(gameDetail, selectedGame, activeIndex);
	const { clock, live } = scoreboardState(
		selectedGame,
		gameDetail,
		activeIndex,
		isLiveStatus(selectedGame.status),
	);
	const date = new Date(selectedGame.start_time).toLocaleDateString("en-US", {
		timeZone: "America/New_York",
		month: "short",
		day: "numeric",
		year: "numeric",
	});
	return (
		<section aria-labelledby="team-stats">
			<div className="flex min-h-12 items-center justify-between gap-2 border-b">
				<h2
					id="team-stats"
					className="font-serif text-xl italic tracking-tight sm:text-2xl"
				>
					Team stats
				</h2>
				<span className="text-right text-xs text-muted-foreground">
					{live
						? "Live · "
						: activeIndex !== null && !clock.startsWith("Final")
							? "Through "
							: ""}
					<span className={clock.includes("·") ? "font-mono" : undefined}>
						{clock}
					</span>
				</span>
			</div>
			<table aria-labelledby="team-stats" className="w-full table-fixed">
				<thead>
					<tr className="h-11 border-b text-xs">
						<th
							scope="col"
							className="w-1/5 text-left font-medium"
							style={{ color: "var(--away)" }}
						>
							<span className="sr-only">Away team </span>
							{selectedGame.away.abbrev}
						</th>
						<th scope="col" className="font-normal text-muted-foreground">
							<span className="sr-only">Statistic</span>
							<time
								aria-hidden="true"
								className="font-mono"
								dateTime={selectedGame.start_time}
							>
								{date}
							</time>
						</th>
						<th
							scope="col"
							className="w-1/5 text-right font-medium"
							style={{ color: "var(--home)" }}
						>
							<span className="sr-only">Home team </span>
							{selectedGame.home.abbrev}
						</th>
					</tr>
				</thead>
				<tbody>
					{rows.map(([key, label]) => (
						<StatRow
							key={key}
							label={label}
							awayVal={stats.away[key]}
							homeVal={stats.home[key]}
						/>
					))}
				</tbody>
			</table>
		</section>
	);
}
