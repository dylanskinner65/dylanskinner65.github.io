import type React from "react";
import type { Game, GameDetail } from "@/features/nhl/types";
import { getTeamColor, teamInkVars } from "@/features/nhl/utils/teams";

interface WinProbabilityGaugeProps {
	gameDetail: GameDetail;
	selectedGame: Game;
}

export function WinProbabilityGauge({
	gameDetail,
	selectedGame,
}: WinProbabilityGaugeProps) {
	return (
		<div className="border-t border-foreground/5 mt-6 pt-5 flex flex-col items-center justify-center">
			<span className="mb-1.5 font-serif text-lg italic">
				Active Live Win Probability
			</span>
			{gameDetail.trajectory.length > 0 &&
				(() => {
					const latestProb =
						gameDetail.trajectory[gameDetail.trajectory.length - 1]
							.home_win_prob;
					const isHomeFavored = latestProb >= 0.5;
					const displayProb = isHomeFavored ? latestProb : 1 - latestProb;
					const displayTeamName = isHomeFavored
						? selectedGame.home.name
						: selectedGame.away.name;

					const homeColor = getTeamColor(
						selectedGame.home.name,
						selectedGame.home.abbrev,
					);
					const awayColor = getTeamColor(
						selectedGame.away.name,
						selectedGame.away.abbrev,
					);

					return (
						<div className="flex flex-col items-center w-full max-w-md">
							<span
								className="text-3xl font-semibold tabular-nums text-(color:--team-ink) md:text-4xl dark:text-(color:--team-ink-dark)"
								style={
									teamInkVars(
										isHomeFavored ? homeColor : awayColor,
									) as React.CSSProperties
								}
							>
								{Math.round(displayProb * 100)}%
							</span>
							<span className="text-xs font-bold text-muted-foreground mt-0.5 text-center">
								{displayTeamName} chance to win
							</span>

							{/* Premium Tactile Dual-Color Probability Bar */}
							<div className="w-full h-3 bg-foreground/5 rounded-full overflow-hidden mt-5 flex relative border border-foreground/10">
								<div
									className="h-full transition-all duration-500 ease-out"
									style={{
										width: `${(1 - latestProb) * 100}%`,
										backgroundColor: awayColor,
									}}
								/>
								<div
									className="h-full transition-all duration-500 ease-out"
									style={{
										width: `${latestProb * 100}%`,
										backgroundColor: homeColor,
									}}
								/>
								{/* Glowing Dividing Indicator Dot */}
								<div
									className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-background border-2 border-foreground transition-all duration-500 ease-out pointer-events-none"
									style={{
										left: `calc(${(1 - latestProb) * 100}% - 8px)`,
									}}
								/>
							</div>
						</div>
					);
				})()}
		</div>
	);
}
