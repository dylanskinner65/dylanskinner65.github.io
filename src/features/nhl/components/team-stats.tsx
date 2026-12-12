import { StatRow } from "@/features/nhl/components/stat-row";
import { TeamLogo } from "@/features/nhl/components/team-logo";
import type { Game, GameDetail } from "@/features/nhl/types";
import { getAggregatedStats, playClock } from "@/features/nhl/utils/plays";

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
	const play =
		activeIndex === null ? undefined : gameDetail.trajectory[activeIndex];
	return (
		<section>
			<div className="mb-3 flex items-center justify-between">
				<h2 className="font-serif text-xl italic tracking-tight sm:text-2xl">
					Team stats
				</h2>
				<span className="text-xs text-muted-foreground">
					{play ? `Through ${playClock(play)}` : "Game totals"}
				</span>
			</div>
			<div className="flex items-center justify-between border-y py-2 text-sm font-medium">
				<span className="flex items-center gap-2">
					<TeamLogo team={selectedGame.away} className="size-6" />
					{selectedGame.away.abbrev}
				</span>
				<span className="flex items-center gap-2">
					{selectedGame.home.abbrev}
					<TeamLogo team={selectedGame.home} className="size-6" />
				</span>
			</div>
			{rows.map(([key, label]) => (
				<StatRow
					key={key}
					label={label}
					awayVal={stats.away[key]}
					homeVal={stats.home[key]}
				/>
			))}
		</section>
	);
}
