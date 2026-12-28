const NHL_TIME_ZONE = "America/New_York";
export const NHL_SITE_URL = "https://dylanskinner.dev";

const easternDate = new Intl.DateTimeFormat("en-US", {
	timeZone: NHL_TIME_ZONE,
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});

export function nhlDate(value: Date | string = new Date()): string {
	const parts = easternDate.formatToParts(new Date(value));
	const get = (type: string) => parts.find((part) => part.type === type)?.value;
	return `${get("year")}-${get("month")}-${get("day")}`;
}

export function isNhlDate(value: string): boolean {
	return (
		/^\d{4}-\d{2}-\d{2}$/.test(value) &&
		!Number.isNaN(Date.parse(`${value}T12:00:00Z`)) &&
		new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value
	);
}

export function shiftNhlDate(value: string, days: number): string {
	const date = new Date(`${value}T12:00:00Z`);
	date.setUTCDate(date.getUTCDate() + days);
	return date.toISOString().slice(0, 10);
}

// Resolve each midnight separately: DST days can be 23 or 25 hours long.
export function nhlDayBounds(value: string): { start: string; end: string } {
	if (!isNhlDate(value)) throw new Error("Invalid NHL date");
	const midnight = (day: string) => {
		const target = Date.parse(`${day}T00:00:00Z`);
		let instant = target;
		for (let i = 0; i < 3; i++) {
			const parts = new Intl.DateTimeFormat("en-US", {
				timeZone: NHL_TIME_ZONE,
				year: "numeric",
				month: "2-digit",
				day: "2-digit",
				hour: "2-digit",
				minute: "2-digit",
				second: "2-digit",
				hourCycle: "h23",
			}).formatToParts(new Date(instant));
			const get = (type: string) =>
				parts.find((part) => part.type === type)?.value;
			const wall = Date.parse(
				`${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}Z`,
			);
			instant += target - wall;
		}
		return instant;
	};
	return {
		start: new Date(midnight(value)).toISOString(),
		end: new Date(midnight(shiftNhlDate(value, 1)) - 1).toISOString(),
	};
}

export function gameSlug(away: string, home: string): string {
	return `${away}-${home}`.toLowerCase();
}

/**
 * The track record of one exact version. The performance page has two reports,
 * each with its own version, and says so if either hasn't scored this one.
 * A daily forecast is scored by days before the game. The tracker's estimates
 * are scored at a checkpoint.
 */
export function performancePath(
	version: string,
	checkpoint?: "pregame" | "closing",
): string {
	const params = new URLSearchParams({ version, forecast_version: version });
	if (checkpoint) params.set("checkpoint", checkpoint);
	return `/live-nhl/performance?${params}${checkpoint ? "" : "#before-puck-drop"}`;
}

export type GameView = "timeline" | "replay" | "shots";

/** The play a link asks for. Text that isn't an event ID stays as written, so
 * a damaged link can be reported instead of opening another play. */
export type Moment = number | string;

export function gameSearch(
	view: GameView,
	moment: Moment | undefined,
	current?: URLSearchParams,
) {
	const params = new URLSearchParams(current);
	if (moment === undefined) params.delete("t");
	else params.set("t", typeof moment === "number" ? `e${moment}` : moment);
	if (view === "timeline") params.delete("view");
	else params.set("view", view);
	params.delete("hide");
	const query = params.toString();
	return query ? `?${query}` : "";
}

export function gamePath(
	id: string | number,
	away: string,
	home: string,
	eventId?: number,
	view: GameView = "timeline",
): string {
	return `/live-nhl/game/${encodeURIComponent(id)}/${gameSlug(away, home)}${gameSearch(view, eventId)}`;
}

export function parseMoment(value: string | null): number | null {
	if (!value || !/^e\d+$/.test(value)) return null;
	const id = Number(value.slice(1));
	return Number.isSafeInteger(id) ? id : null;
}

export function isLiveStatus(status: string): boolean {
	return ["live", "crit", "inprogress"].includes(
		status.toLowerCase().replace(/[\s_-]/g, ""),
	);
}

export const parseGameId = (value: string | undefined) =>
	value && /^\d+$/.test(value) && Number.isSafeInteger(Number(value))
		? Number(value)
		: null;
