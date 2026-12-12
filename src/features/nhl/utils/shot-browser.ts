import type { Game, PlayEvent } from "@/features/nhl/types";
import { isLiveStatus } from "@/features/nhl/utils/links";
import { periodLabel, playClock } from "@/features/nhl/utils/plays";
import type { Shot } from "@/features/nhl/utils/shots";

export function shotScope(
	game: Game,
	play: PlayEvent | null | undefined,
	allowFullGame: boolean,
) {
	if (play)
		return play.period_type === "SO"
			? "Through overtime"
			: `Through ${playClock(play, true)}`;
	if (!allowFullGame) return "No plays yet";
	if (isLiveStatus(game.status) && game.period_type !== "SO") {
		if (game.clock?.inIntermission) return "Intermission";
		if (game.clock?.timeRemaining)
			return `${periodLabel(game)} · ${game.clock.timeRemaining} left`;
	}
	return "Full game";
}

export function shotName(game: Game, shot: Shot) {
	const { play, side, outcome } = shot;
	return `${playClock(play, true)} · ${side ? game[side].abbrev : "Unknown team"} · ${play.shooterName ?? "Unknown shooter"} · ${outcome}`;
}

function normalize(text: string) {
	return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function searchShots(game: Game, shots: Shot[], query: string) {
	const words = normalize(query.trim()).split(/\s+/);
	return shots.filter((shot) => {
		const text = normalize(
			`${shotName(game, shot)} ${shot.side ? game[shot.side].name : ""} ${shot.play.shotType ?? ""}`,
		);
		return words.every((word) => text.includes(word));
	});
}
