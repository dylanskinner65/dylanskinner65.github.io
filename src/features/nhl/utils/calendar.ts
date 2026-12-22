import { nhlDate } from "@/features/nhl/utils/links";

export interface CalendarDay {
	day: string;
	game_count: number | null;
	synced_at: string | null;
}

export function monthStart(day: string) {
	return `${day.slice(0, 7)}-01`;
}

export function monthOf(day: string) {
	const first = monthStart(day);
	const end = new Date(`${first}T12:00:00Z`);
	end.setUTCMonth(end.getUTCMonth() + 1, 0);
	return Array.from(
		{ length: end.getUTCDate() },
		(_, i) => first.slice(0, 8) + String(i + 1).padStart(2, "0"),
	);
}

export function gameCount(count: number) {
	return `${count} ${count === 1 ? "game" : "games"}`;
}

const syncTime = new Intl.DateTimeFormat("en-US", {
	timeZone: "America/New_York",
	month: "short",
	year: "numeric",
	day: "numeric",
	hour: "numeric",
	minute: "2-digit",
});

export function syncLabel(value: string) {
	return `Synced ${syncTime.format(new Date(value))} ET`;
}

// A completed import after Eastern midnight covers the whole preceding
// day. Its history stays valid even after the next season takes over.
export function calendarStatus(row: CalendarDay | undefined, now = Date.now()) {
	if (row?.game_count == null || !row.synced_at) return "unknown";
	const synced = Date.parse(row.synced_at);
	if (!Number.isFinite(synced)) return "unknown";
	return now - synced > 36 * 60 * 60_000 && nhlDate(row.synced_at) <= row.day
		? "stale"
		: "known";
}

// An empty games table alone is never evidence of an off day. Conversely,
// always keep usable matchups when coverage is missing or counts disagree.
export function scheduleStatus(
	shown: number | undefined,
	row: CalendarDay | undefined,
	loading: boolean,
	failed: boolean,
): "loading" | "unavailable" | "partial" | "stale" | "ready" | "empty" {
	if (loading) return "loading";
	if (failed) return shown ? "stale" : "unavailable";
	const coverage = calendarStatus(row);
	if (coverage === "unknown") return shown ? "partial" : "unavailable";
	if (coverage === "stale") return "stale";
	if (shown !== row?.game_count) return "partial";
	return shown ? "ready" : "empty";
}

export function scheduleSummary(
	status: ReturnType<typeof scheduleStatus>,
	shown: number,
	expected: number | null | undefined,
) {
	switch (status) {
		case "loading":
			return "Loading schedule…";
		case "unavailable":
			return expected ? `${gameCount(expected)} · ET` : "Unavailable";
		case "stale":
			return shown ? `${shown} listed · ET` : "Out of date";
		case "partial":
			return expected && shown < expected
				? `${shown} of ${gameCount(expected)} · ET`
				: `${shown} listed · ET`;
		default:
			return `${gameCount(shown)} · ET`;
	}
}
