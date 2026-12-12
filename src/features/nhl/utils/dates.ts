import type { Game } from "@/features/nhl/types";
import { isLiveStatus } from "@/features/nhl/utils/links";
import { isPregame } from "@/features/nhl/utils/plays";

export function dateLabel(day: string) {
	// The calendar key already represents an Eastern day, irrespective of the reader's zone.
	return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
		timeZone: "UTC",
		month: "short",
		day: "numeric",
		year: "numeric",
	});
}

export function nearbyDays(days: string[], day: string) {
	return {
		previous: days.filter((key) => key < day).at(-1),
		next: days.find((key) => key > day),
	};
}

export const LIVE_INTERVAL = 15_000;

/** Wake at puck drop even when a tab has been open for hours. */
export function pollInterval(game: Game, now = Date.now()): number | false {
	if (isLiveStatus(game.status)) return LIVE_INTERVAL;
	if (!isPregame(game)) return false;
	const untilStart = Date.parse(game.start_time) - now;
	// Avoid polling stale scheduled games indefinitely. Live games keep updating through overtime.
	if (!Number.isFinite(untilStart) || untilStart < -6 * 60 * 60_000)
		return false;
	return Math.max(LIVE_INTERVAL, Math.min(5 * 60_000, untilStart));
}
