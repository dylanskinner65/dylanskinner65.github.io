import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Game } from "@/features/nhl/types";
import { isLiveStatus } from "@/features/nhl/utils/links";
import {
	isFinal,
	isPregame,
	periodLabel,
	startTime,
} from "@/features/nhl/utils/plays";

interface GameCarouselProps {
	games: Game[];
	hideFuture: boolean;
	selectedGameId: number | null;
	onSelectGame: (game: Game) => void;
}

function gameLabel(game: Game) {
	const away = game.away.abbrev;
	const home = game.home.abbrev;
	if (isPregame(game)) return `${away} at ${home} · ${startTime(game)}`;
	const status = isLiveStatus(game.status)
		? `Live ${periodLabel(game)}`
		: isFinal(game)
			? game.period > 3
				? `Final / ${periodLabel(game)}`
				: "Final"
			: game.status;
	return `${away} ${game.away.score}–${game.home.score} ${home} · ${status}`;
}

export function GameCarousel({
	games,
	hideFuture,
	selectedGameId,
	onSelectGame,
}: GameCarouselProps) {
	if (!games.length) return null;
	const index = games.findIndex((game) => game.game_id === selectedGameId);
	const previous = games[index - 1];
	const next = games[index + 1];
	return (
		<div className="flex min-w-0 items-center sm:gap-1">
			<Button
				variant="ghost"
				size="icon-lg"
				aria-disabled={!previous}
				className="aria-disabled:opacity-50 aria-disabled:pointer-events-none"
				aria-label="Previous game"
				onClick={() => {
					if (previous) onSelectGame(previous);
				}}
			>
				<ChevronLeft />
			</Button>
			<select
				aria-label="Choose a game"
				className="h-10 min-w-0 flex-1 rounded-md border border-input bg-accent px-1 text-xs min-[376px]:text-sm font-medium text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring sm:px-2 dark:scheme-dark"
				value={index < 0 ? "" : (selectedGameId ?? "")}
				onChange={({ currentTarget }) => {
					const game = games.find(
						(item) => item.game_id === Number(currentTarget.value),
					);
					if (game) onSelectGame(game);
				}}
			>
				{index < 0 && (
					<option disabled value="">
						Choose a game
					</option>
				)}
				{games.map((game) => (
					<option key={game.game_id} value={game.game_id}>
						{hideFuture
							? `${game.away.abbrev} at ${game.home.abbrev} · Score hidden`
							: gameLabel(game)}
					</option>
				))}
			</select>
			<Button
				variant="ghost"
				size="icon-lg"
				aria-disabled={!next}
				className="aria-disabled:opacity-50 aria-disabled:pointer-events-none"
				aria-label="Next game"
				onClick={() => {
					if (next) onSelectGame(next);
				}}
			>
				<ChevronRight />
			</Button>
		</div>
	);
}
