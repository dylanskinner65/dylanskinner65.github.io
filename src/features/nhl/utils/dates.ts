import type { Game } from "@/features/nhl/types";
import {
	isLiveStatus,
	nhlDate,
	nhlDayBounds,
	shiftNhlDate,
} from "@/features/nhl/utils/links";
import { isPregame } from "@/features/nhl/utils/plays";

// Calendar keys already represent Eastern dates. Keep them stable in the
// reader's zone, and reuse these formatters as the chart cursor moves.
const calendarFormat = (options: Intl.DateTimeFormatOptions) =>
	new Intl.DateTimeFormat("en-US", {
		timeZone: "UTC",
		month: "short",
		day: "numeric",
		...options,
	});
const fullDate = calendarFormat({ year: "numeric" });
const withWeekday = calendarFormat({ weekday: "short" });
const shortDate = calendarFormat({});

export function dateLabel(day: string) {
	return fullDate.format(new Date(`${day}T12:00:00Z`));
}

const checkTime = (options: Intl.DateTimeFormatOptions) =>
	new Intl.DateTimeFormat("en-US", {
		timeZone: "America/New_York",
		hour: "numeric",
		minute: "2-digit",
		...options,
	});
const minutes = checkTime({});
const seconds = checkTime({ second: "2-digit" });
const fullCheck = checkTime({
	month: "long",
	day: "numeric",
	year: "numeric",
	second: "2-digit",
	timeZoneName: "short",
});

export function checkedTime(
	timestamp: number,
	live: boolean,
	today = nhlDate(),
) {
	const date = new Date(timestamp);
	const day = nhlDate(date);
	const prefix = day === today ? "" : `${scheduleLabel(day, false)}, `;
	return {
		iso: date.toISOString(),
		short: `${prefix}${(live ? seconds : minutes).format(date)} ET`,
		full: fullCheck.format(date),
	};
}

const recorded = checkTime({
	month: "short",
	day: "numeric",
	year: "numeric",
});

/** A stored instant with its date and zone, or null if it can't be read. */
export function recordedTime(value: string | null) {
	const at = Date.parse(value ?? "");
	return Number.isFinite(at)
		? {
				iso: new Date(at).toISOString(),
				text: `${recorded.format(at)} ET`,
			}
		: null;
}

export function nearbyDays(days: string[], day: string) {
	return {
		previous: days.filter((key) => key < day).at(-1),
		next: days.find((key) => key > day),
	};
}

// Timers track elapsed time. If the wall clock moves back, the first
// timeout can fire while it is still yesterday in New York.
export function atNextNhlMidnight(day: string, wake: () => void) {
	const midnight = Date.parse(nhlDayBounds(day).end) + 1;
	let timer: ReturnType<typeof setTimeout> | undefined;
	function check() {
		const remaining = midnight - Date.now();
		if (remaining > 0) timer = setTimeout(check, remaining);
		else wake();
	}
	check();
	return () => clearTimeout(timer);
}

export const LIVE_INTERVAL = 15_000;
export const PREGAME_INTERVAL = 5 * 60_000;

/** Check for morning odds on game day and accelerate at puck drop. */
export function pollInterval(game: Game, now = Date.now()): number | false {
	if (isLiveStatus(game.status)) return LIVE_INTERVAL;
	if (!isPregame(game)) return false;
	const untilStart = Date.parse(game.start_time) - now;
	// Avoid polling stale scheduled games indefinitely. Live games keep updating through overtime.
	if (!Number.isFinite(untilStart) || untilStart < -6 * 60 * 60_000)
		return false;
	if (untilStart > 0 && nhlDate(game.start_time) !== nhlDate(new Date(now)))
		return false;
	return Math.max(LIVE_INTERVAL, Math.min(PREGAME_INTERVAL, untilStart));
}

// Background tabs can skip the poll at puck drop. Let focus refresh a
// scheduled game on the live cadence once it is within one pregame poll.
export function scheduleStaleTime(games: Game[] = [], now = Date.now()) {
	for (const game of games) {
		const delay = pollInterval(game, now);
		if (delay !== false && delay < PREGAME_INTERVAL) return LIVE_INTERVAL;
	}
	return PREGAME_INTERVAL;
}

export function scheduleLabel(day: string, weekday = true) {
	return (weekday ? withWeekday : shortDate).format(
		new Date(`${day}T12:00:00Z`),
	);
}

export function weekOf(day: string) {
	const offset = new Date(`${day}T12:00:00Z`).getUTCDay();
	return Array.from({ length: 7 }, (_, i) => shiftNhlDate(day, i - offset));
}

// Clamp Jan 31 → Feb 28/29 instead of spilling into March.
export function shiftMonth(day: string, months: number) {
	const end = new Date(`${day}T12:00:00Z`);
	const date = end.getUTCDate();
	end.setUTCMonth(end.getUTCMonth() + months + 1, 0);
	end.setUTCDate(Math.min(date, end.getUTCDate()));
	return end.toISOString().slice(0, 10);
}
