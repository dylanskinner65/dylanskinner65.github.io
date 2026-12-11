import { Empty } from "@/components/ui/empty";
import type { Game } from "@/features/nhl/types";
import { parseLocalDateString } from "@/features/nhl/utils/dates";
import { nhlDate, shiftNhlDate } from "@/features/nhl/utils/links";

interface GameCarouselProps {
	games: Game[];
	selectedDate: string;
	selectedGameId: number | null;
	isScheduleLoading: boolean;
	onSelectGame: (gameId: number) => void;
}

export function GameCarousel({
	games,
	selectedDate,
	selectedGameId,
	isScheduleLoading,
	onSelectGame,
}: GameCarouselProps) {
	return (
		<div className="mb-8 w-full overflow-hidden">
			<h3 className="mb-3 font-serif text-lg italic">
				{(() => {
					const todayStr = nhlDate(new Date());
					const yesterdayStr = shiftNhlDate(nhlDate(), -1);
					const tomorrowStr = shiftNhlDate(nhlDate(), 1);

					if (selectedDate === todayStr) return "Today's NHL Matchups";
					if (selectedDate === yesterdayStr) return "Yesterday's NHL Matchups";
					if (selectedDate === tomorrowStr) return "Tomorrow's NHL Matchups";

					const d = parseLocalDateString(selectedDate);
					return `${d.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}'s NHL Matchups`;
				})()}
			</h3>
			{games.length === 0 ? (
				<Empty className="border text-muted-foreground">
					{isScheduleLoading
						? "Loading schedule..."
						: (() => {
								const todayStr = nhlDate(new Date());
								const yesterdayStr = shiftNhlDate(nhlDate(), -1);
								const tomorrowStr = shiftNhlDate(nhlDate(), 1);

								if (selectedDate === todayStr)
									return "No games scheduled for today.";
								if (selectedDate === yesterdayStr)
									return "No games scheduled for yesterday.";
								if (selectedDate === tomorrowStr)
									return "No games scheduled for tomorrow.";

								const d = parseLocalDateString(selectedDate);
								const dateStr = d.toLocaleDateString([], {
									weekday: "long",
									month: "short",
									day: "numeric",
								});
								return `No games scheduled for ${dateStr}.`;
							})()}
				</Empty>
			) : (
				<div className="flex gap-4 overflow-x-auto pb-3 w-full snap-x snap-mandatory scroll-smooth px-2">
					{games.map((game) => (
						<button
							type="button"
							key={game.game_id}
							onClick={() => onSelectGame(game.game_id)}
							className={`p-4 rounded-xl border shrink-0 w-56 md:w-64 text-left transition-all snap-center ${
								selectedGameId === game.game_id
									? "bg-primary/10 border-primary"
									: "bg-foreground/[0.02] border-foreground/5 hover:bg-foreground/[0.04]"
							}`}
						>
							<div className="flex justify-between items-center text-xs text-muted-foreground mb-2 font-bold">
								<span>
									{new Date(game.start_time).toLocaleTimeString([], {
										hour: "2-digit",
										minute: "2-digit",
									})}
								</span>
								{(() => {
									const statusLower = (game.status || "").toLowerCase();
									if (statusLower === "live" || statusLower === "crit") {
										return (
											<span className="flex items-center gap-1 text-destructive font-semibold">
												<span className="h-1.5 w-1.5 bg-destructive rounded-full" />
												LIVE (
												{game.period <= 3
													? `P${game.period}`
													: game.period === 4
														? "OT"
														: `${game.period - 3}OT`}
												)
											</span>
										);
									}
									if (statusLower === "final" || statusLower === "off") {
										return (
											<span className="text-muted-foreground font-semibold">
												FINAL
												{game.period > 3
													? ` / ${game.period === 4 ? "OT" : `${game.period - 3}OT`}`
													: ""}
											</span>
										);
									}
									return <span className="text-primary">Pre-game</span>;
								})()}
							</div>

							<div className="space-y-2 font-bold">
								<div className="flex justify-between items-center text-sm">
									<span className="flex items-center gap-2 truncate">
										<img
											src={game.away.logo}
											alt=""
											className="w-5 h-5 shrink-0"
										/>
										{game.away.abbrev}
									</span>
									<span>{game.away.score}</span>
								</div>
								<div className="flex justify-between items-center text-sm">
									<span className="flex items-center gap-2 truncate">
										<img
											src={game.home.logo}
											alt=""
											className="w-5 h-5 shrink-0"
										/>
										{game.home.abbrev}
									</span>
									<span>{game.home.score}</span>
								</div>
							</div>
						</button>
					))}
				</div>
			)}
		</div>
	);
}
