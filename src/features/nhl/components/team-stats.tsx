import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { StatRow } from "@/features/nhl/components/stat-row";
import type { Game, GameDetail } from "@/features/nhl/types";
import { getAggregatedStats } from "@/features/nhl/utils/plays";
import { getTeamColor } from "@/features/nhl/utils/teams";

interface TeamStatsProps {
	gameDetail: GameDetail;
	selectedGame: Game;
	activeIndex: number | null;
}

export function TeamStats({
	gameDetail,
	selectedGame,
	activeIndex,
}: TeamStatsProps) {
	return (
		<div className="space-y-3">
			<div className="flex justify-between items-center">
				<h3 className="font-serif text-lg italic">
					Live Team Stats Aggregation
				</h3>
				{activeIndex !== null && (
					<Badge variant="active">Scrubber active</Badge>
				)}
			</div>

			<Card className="block space-y-6 p-4 md:p-6">
				{(() => {
					const stats = getAggregatedStats(
						gameDetail,
						selectedGame,
						activeIndex,
					);
					const homeColor = getTeamColor(
						selectedGame.home.name,
						selectedGame.home.abbrev,
					);
					const awayColor = getTeamColor(
						selectedGame.away.name,
						selectedGame.away.abbrev,
					);

					// Determine status text based on active scrubber
					let statusText = "Showing Final Game Stats";
					if (activeIndex !== null && gameDetail) {
						const activeEvent = gameDetail.trajectory[activeIndex];
						if (activeEvent) {
							const p = activeEvent.period;
							const min = Math.floor(
								((3600 - activeEvent.seconds_remaining) % 1200) / 60,
							);
							const sec = String(
								Math.floor((3600 - activeEvent.seconds_remaining) % 60),
							).padStart(2, "0");
							statusText = `Stats up to: ${p <= 3 ? `P${p}` : p === 4 ? "OT" : `${p - 3}OT`} • ${min}:${sec}`;
						}
					}

					return (
						<>
							<div className="flex justify-between items-center border-b border-foreground/5 pb-3">
								<div className="flex items-center gap-2">
									<img
										src={selectedGame.home.logo}
										alt=""
										className="w-6 h-6 shrink-0"
									/>
									<span className="font-semibold text-sm">
										{selectedGame.home.abbrev}
									</span>
								</div>
								<span className="text-xs font-bold text-muted-foreground px-2.5 py-1 rounded-lg bg-foreground/5 select-none tabular-nums">
									{statusText}
								</span>
								<div className="flex items-center gap-2">
									<span className="font-semibold text-sm">
										{selectedGame.away.abbrev}
									</span>
									<img
										src={selectedGame.away.logo}
										alt=""
										className="w-6 h-6 shrink-0"
									/>
								</div>
							</div>

							<div className="space-y-1">
								<StatRow
									label="Goals"
									homeVal={stats.home.goals}
									awayVal={stats.away.goals}
									homeColor={homeColor}
									awayColor={awayColor}
								/>
								<StatRow
									label="Shots on Goal"
									homeVal={stats.home.shots}
									awayVal={stats.away.shots}
									homeColor={homeColor}
									awayColor={awayColor}
								/>
								<StatRow
									label="Blocked Shots"
									homeVal={stats.home.blocked}
									awayVal={stats.away.blocked}
									homeColor={homeColor}
									awayColor={awayColor}
								/>
								<StatRow
									label="Faceoff Wins"
									homeVal={stats.home.faceoffs}
									awayVal={stats.away.faceoffs}
									homeColor={homeColor}
									awayColor={awayColor}
								/>
								<StatRow
									label="Hits"
									homeVal={stats.home.hits}
									awayVal={stats.away.hits}
									homeColor={homeColor}
									awayColor={awayColor}
								/>
								<StatRow
									label="Takeaways"
									homeVal={stats.home.takeaways}
									awayVal={stats.away.takeaways}
									homeColor={homeColor}
									awayColor={awayColor}
								/>
								<StatRow
									label="Giveaways"
									homeVal={stats.home.giveaways}
									awayVal={stats.away.giveaways}
									homeColor={homeColor}
									awayColor={awayColor}
								/>
								<StatRow
									label="Penalties"
									homeVal={stats.home.penalties}
									awayVal={stats.away.penalties}
									homeColor={homeColor}
									awayColor={awayColor}
								/>
								<StatRow
									label="Missed Shots"
									homeVal={stats.home.missed}
									awayVal={stats.away.missed}
									homeColor={homeColor}
									awayColor={awayColor}
								/>
							</div>
						</>
					);
				})()}
			</Card>
		</div>
	);
}
