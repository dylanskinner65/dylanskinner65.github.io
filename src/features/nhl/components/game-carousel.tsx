import { TeamLogo } from "@/features/nhl/components/team-logo";
import type { Game } from "@/features/nhl/types";
import { parseLocalDateString } from "@/features/nhl/utils/dates";
import { isLiveStatus } from "@/features/nhl/utils/links";
import {
	isFinal,
	isPregame,
	periodLabel,
	startTime,
} from "@/features/nhl/utils/plays";

interface GameCarouselProps {
	games: Game[];
	selectedDate: string;
	selectedGameId: number | null;
	isScheduleLoading: boolean;
	onSelectGame: (gameId: number) => void;
}

function gameLabel(game: Game) {
	if (isLiveStatus(game.status)) return `Live · ${periodLabel(game)}`;
	if (isFinal(game))
		return game.period > 3 ? `Final / ${periodLabel(game)}` : "Final";
	return isPregame(game) ? startTime(game) : game.status;
}

export function GameCarousel({
	games,
	selectedDate,
	selectedGameId,
	isScheduleLoading,
	onSelectGame,
}: GameCarouselProps) {
	if (!games.length) {
		const date = parseLocalDateString(selectedDate).toLocaleDateString([], {
			weekday: "long",
			month: "short",
			day: "numeric",
		});
		return (
			<p role="status" className="mb-4 py-3 text-sm text-muted-foreground">
				{isScheduleLoading
					? "Loading schedule…"
					: `No games scheduled for ${date}.`}
			</p>
		);
	}
	return (
		<div className="mb-4 flex snap-x gap-2 overflow-x-auto py-2">
			{games.map((game) => (
				<button
					type="button"
					key={game.game_id}
					title={startTime(game)}
					onClick={() => onSelectGame(game.game_id)}
					aria-pressed={selectedGameId === game.game_id}
					className="shrink-0 snap-center rounded-md px-3 py-2 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground"
				>
					<span className="flex items-center justify-center gap-2 font-medium">
						<TeamLogo team={game.away} className="size-5" />
						{game.away.abbrev}
						<span className="font-mono">
							{isPregame(game) ? "@" : `${game.away.score}–${game.home.score}`}
						</span>
						{game.home.abbrev}
						<TeamLogo team={game.home} className="size-5" />
					</span>
					<span className="text-xs">
						{isLiveStatus(game.status) && (
							<span className="mr-1 inline-block size-1.5 rounded-full bg-success" />
						)}
						{gameLabel(game)}
					</span>
				</button>
			))}
		</div>
	);
}
