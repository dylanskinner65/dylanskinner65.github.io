import { Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { WinProbabilityGauge } from "@/features/nhl/components/win-probability-gauge";
import type { Game, GameDetail, GameOdds } from "@/features/nhl/types";
import {
	formatAmericanOdds,
	getGameStatusText,
} from "@/features/nhl/utils/plays";

interface ScoreboardProps {
	gameDetail: GameDetail;
	selectedGame: Game;
	gameOdds: GameOdds | null;
	activeIndex: number | null;
	hasMoment: boolean;
	isGameLive: boolean;
	isPolling: boolean;
	shareFeedback: string;
	onShare: (moment: boolean) => void;
	onTogglePolling: () => void;
}

export function Scoreboard({
	gameDetail,
	selectedGame,
	gameOdds,
	activeIndex,
	hasMoment,
	isGameLive,
	isPolling,
	shareFeedback,
	onShare,
	onTogglePolling,
}: ScoreboardProps) {
	const event =
		activeIndex === null ? undefined : gameDetail.trajectory[activeIndex];
	const prior = (side: "home" | "away") => {
		const prob = gameDetail.pregame?.[`${side}_win_probability`];
		return prob == null
			? "Pregame unavailable"
			: `Pregame ${Math.round(prob * 100)}%`;
	};
	const unverified = [
		gameDetail.pregame,
		...gameDetail.trajectory.map((play) => play.prediction),
	].some((row) => row && !row.prediction_source);
	return (
		<Card className="relative block overflow-hidden p-4 md:p-6">
			<div className="flex flex-wrap justify-end items-center gap-2 mb-4">
				<Button size="sm" variant="outline" onClick={() => onShare(false)}>
					Share
				</Button>
				{hasMoment && (
					<Button size="sm" variant="outline" onClick={() => onShare(true)}>
						Share this moment
					</Button>
				)}
				<span role="status" className="text-xs">
					{shareFeedback}
				</span>
				{isGameLive && (
					<Button
						size="sm"
						variant={isPolling ? "default" : "outline"}
						onClick={onTogglePolling}
					>
						<Activity />
						{isPolling ? "Real-time updates ON" : "Turn real-time ON"}
					</Button>
				)}
			</div>

			{/* Desktop Scoreboard Layout */}
			<div className="hidden md:flex flex-row justify-between items-center gap-6 mt-6 md:mt-0">
				{/* Away Team Details */}
				<div className="flex items-center gap-4 flex-1 justify-end font-bold">
					<div className="text-right">
						<h4 className="text-2xl font-semibold">{selectedGame.away.name}</h4>
						<p className="text-xs text-muted-foreground font-medium">
							{prior("away")}
						</p>
					</div>
					<img src={selectedGame.away.logo} alt="" className="w-20 h-20" />
					<span className="text-5xl font-semibold">
						{event?.away_score ?? selectedGame.away.score}
					</span>
				</div>

				{/* Matchup Mid-Separator */}
				<div className="text-center shrink-0 flex flex-col items-center justify-center">
					{(() => {
						const statusText = getGameStatusText(
							gameDetail,
							selectedGame,
							activeIndex,
							isGameLive,
						);
						const isLiveOrIntermission =
							statusText.startsWith("LIVE") ||
							statusText.includes("Intermission") ||
							statusText.includes("Period");
						const isFinal = statusText.includes("FINAL");

						return (
							<span
								className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold ${
									isLiveOrIntermission
										? "bg-primary/10 border-primary/20 text-primary"
										: isFinal
											? "bg-foreground/5 border-foreground/5 text-muted-foreground font-semibold"
											: "bg-foreground/5 border-foreground/5 text-muted-foreground"
								}`}
							>
								{statusText}
							</span>
						);
					})()}
					{gameOdds && (
						<div className="mt-3.5 inline-flex flex-col items-center px-3 py-1.5 rounded-xl bg-foreground/[0.03] border border-foreground/5 text-xs font-semibold text-muted-foreground select-none">
							<div className="text-xs text-muted-foreground mb-0.5 font-semibold">
								{gameOdds.bookmaker} ·{" "}
								{gameOdds.is_closing ? "Closing line" : "Opening line"}
							</div>
							<div className="flex gap-2">
								<span>
									{selectedGame.away.abbrev}{" "}
									{formatAmericanOdds(gameOdds.away_moneyline)}
								</span>
								<span className="opacity-35 font-normal">|</span>
								<span>
									{selectedGame.home.abbrev}{" "}
									{formatAmericanOdds(gameOdds.home_moneyline)}
								</span>
							</div>
							{gameOdds.over_under && (
								<div className="text-xs text-muted-foreground mt-0.5">
									O/U {gameOdds.over_under}
								</div>
							)}
						</div>
					)}
				</div>

				{/* Home Team Details */}
				<div className="flex items-center gap-4 flex-1 justify-start font-bold">
					<span className="text-5xl font-semibold">
						{event?.home_score ?? selectedGame.home.score}
					</span>
					<img src={selectedGame.home.logo} alt="" className="w-20 h-20" />
					<div className="text-left">
						<h4 className="text-2xl font-semibold">{selectedGame.home.name}</h4>
						<p className="text-xs text-muted-foreground font-medium">
							{prior("home")}
						</p>
					</div>
				</div>
			</div>

			{/* Mobile Scoreboard Layout (Classic Horizontal Row) */}
			<div className="flex md:hidden flex-row justify-between items-center w-full gap-2 font-bold mt-8">
				{/* Away Team (Compact) */}
				<div className="flex flex-col items-center flex-1 min-w-0">
					<img src={selectedGame.away.logo} alt="" className="w-12 h-12" />
					<span className="text-sm font-semibold mt-1 truncate max-w-full">
						{selectedGame.away.abbrev}
					</span>
					<span className="text-xs text-muted-foreground font-semibold mt-0.5">
						{prior("away")}
					</span>
				</div>

				{/* Away Score */}
				<div className="text-3xl font-semibold font-mono shrink-0 px-2">
					{event?.away_score ?? selectedGame.away.score}
				</div>

				{/* Mid Divider & Time */}
				<div className="flex flex-col items-center shrink-0 px-1 text-center justify-center">
					{(() => {
						const statusText = getGameStatusText(
							gameDetail,
							selectedGame,
							activeIndex,
							isGameLive,
						);
						const isLiveOrIntermission =
							statusText.startsWith("LIVE") ||
							statusText.includes("Intermission") ||
							statusText.includes("Period");
						const isFinal = statusText.includes("FINAL");

						return (
							<span
								className={`px-2 py-0.5 rounded border text-xs font-semibold ${
									isLiveOrIntermission
										? "bg-primary/10 border-primary/20 text-primary"
										: isFinal
											? "bg-foreground/5 border-foreground/5 text-muted-foreground font-semibold"
											: "bg-foreground/5 border-foreground/5 text-muted-foreground"
								}`}
							>
								{statusText}
							</span>
						);
					})()}
				</div>

				{/* Home Score */}
				<div className="text-3xl font-semibold font-mono shrink-0 px-2">
					{event?.home_score ?? selectedGame.home.score}
				</div>

				{/* Home Team (Compact) */}
				<div className="flex flex-col items-center flex-1 min-w-0">
					<img src={selectedGame.home.logo} alt="" className="w-12 h-12" />
					<span className="text-sm font-semibold mt-1 truncate max-w-full">
						{selectedGame.home.abbrev}
					</span>
					<span className="text-xs text-muted-foreground font-semibold mt-0.5">
						{prior("home")}
					</span>
				</div>
			</div>

			{gameOdds && (
				<div className="flex md:hidden flex-col items-center mt-4 p-2.5 rounded-xl bg-foreground/[0.03] border border-foreground/5 text-xs font-semibold text-muted-foreground w-full select-none">
					<div className="text-xs text-muted-foreground mb-0.5 font-semibold">
						{gameOdds.bookmaker} ·{" "}
						{gameOdds.is_closing ? "Closing line" : "Opening line"}
					</div>
					<div className="flex gap-2">
						<span>
							{selectedGame.away.abbrev}{" "}
							{formatAmericanOdds(gameOdds.away_moneyline)}
						</span>
						<span className="opacity-35 font-normal">|</span>
						<span>
							{selectedGame.home.abbrev}{" "}
							{formatAmericanOdds(gameOdds.home_moneyline)}
						</span>
						{gameOdds.over_under && (
							<>
								<span className="opacity-35 font-normal">|</span>
								<span>O/U {gameOdds.over_under}</span>
							</>
						)}
					</div>
				</div>
			)}

			<WinProbabilityGauge
				activeIndex={activeIndex}
				gameDetail={gameDetail}
				selectedGame={selectedGame}
			/>
			{unverified && (
				<p className="text-xs text-muted-foreground text-center mt-2">
					Some predictions have an unverified source and may have been
					reconstructed after the game.
				</p>
			)}
		</Card>
	);
}
