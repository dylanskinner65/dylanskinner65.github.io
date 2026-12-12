import type React from "react";
import type { Game, GameDetail } from "@/features/nhl/types";
import { probabilityLabel } from "@/features/nhl/utils/plays";
import { getTeamColor, teamInkVars } from "@/features/nhl/utils/teams";

interface WinProbabilityGaugeProps {
	activeIndex: number | null;
	gameDetail: GameDetail;
	selectedGame: Game;
}

export function WinProbabilityGauge({
	activeIndex,
	gameDetail,
	selectedGame,
}: WinProbabilityGaugeProps) {
	const event =
		gameDetail.trajectory[activeIndex ?? gameDetail.trajectory.length - 1];
	return (
		<div className="border-t border-foreground/5 mt-6 pt-5 flex flex-col items-center justify-center">
			<span className="mb-1.5 font-serif text-lg italic">Win probability</span>
			{(() => {
				const latestProb = event?.home_win_prob;
				if (latestProb == null)
					return (
						<span className="text-sm text-muted-foreground">
							{event ? "No estimate for this play" : "No in-game estimates yet"}
						</span>
					);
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
							{displayTeamName} · {probabilityLabel(event)}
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
