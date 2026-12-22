import type { Game, Team } from "@/features/nhl/types";
import { isLiveStatus } from "@/features/nhl/utils/links";
import { isFinal, isPregame, periodLabel } from "@/features/nhl/utils/plays";

const eastern = new Intl.DateTimeFormat("en-US", {
	hour: "numeric",
	minute: "2-digit",
	timeZone: "America/New_York",
});

export function easternStart(game: Game) {
	return eastern.format(new Date(game.start_time));
}

export function puckDrop(game: Game) {
	return `${easternStart(game)} ET`;
}

export function isListed(game: Pick<Game, "status">) {
	return !/^(cancelled|unconfirmed)$/i.test(game.status);
}

export function scheduleException(game: Pick<Game, "status">) {
	switch (game.status.toLowerCase()) {
		case "postponed":
			return "Postponed";
		case "tentative":
			return "Tentative";
		case "cancelled":
			return "Cancelled";
		case "unconfirmed":
			return "Unconfirmed";
		default:
			return null;
	}
}

export function matchup(game: Game) {
	const exception = scheduleException(game);
	const live = isLiveStatus(game.status);
	const scores = live || isFinal(game);
	const status = isPregame(game)
		? puckDrop(game)
		: live
			? `Live · ${periodLabel(game)}`
			: isFinal(game)
				? game.period > 3
					? `Final / ${periodLabel(game)}`
					: "Final"
				: (exception ?? game.status);
	const clock = exception
		? puckDrop(game)
		: live && game.period_type !== "SO"
			? game.clock?.inIntermission
				? "Intermission"
				: game.clock?.timeRemaining
			: undefined;
	const team = (side: Team) =>
		`${side.name} (${side.abbrev})${scores ? ` ${side.score}` : ""}`;
	const label = [`${team(game.away)} at ${team(game.home)}`, status, clock]
		.filter(Boolean)
		.join(", ");
	return { live, scores, status, clock, label };
}
