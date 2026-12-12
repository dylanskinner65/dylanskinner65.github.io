import type { Game, Team } from "@/features/nhl/types";
import { isLiveStatus } from "@/features/nhl/utils/links";
import { isFinal, isPregame, periodLabel } from "@/features/nhl/utils/plays";

const eastern = new Intl.DateTimeFormat("en-US", {
	hour: "numeric",
	minute: "2-digit",
	timeZone: "America/New_York",
});

export function puckDrop(game: Game) {
	return `${eastern.format(new Date(game.start_time))} ET`;
}

// The visual and accessible labels share the same spoiler boundary. Even
// "Final / OT" and a live period give away how a replay develops.
export function matchup(game: Game, hidden: boolean) {
	const live = !hidden && isLiveStatus(game.status);
	const scores = live || (!hidden && isFinal(game));
	const status =
		(hidden && !/^(postponed|cancelled|canceled|ppd)$/i.test(game.status)) ||
		isPregame(game)
			? puckDrop(game)
			: live
				? `Live · ${periodLabel(game)}`
				: isFinal(game)
					? game.period > 3
						? `Final / ${periodLabel(game)}`
						: "Final"
					: game.status;
	const clock =
		live && game.period_type !== "SO"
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
