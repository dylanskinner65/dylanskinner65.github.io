import type { GameDetail, Prediction } from "@/features/nhl/types";
import {
	isNhlDate,
	nhlDate,
	nhlDayBounds,
	shiftNhlDate,
} from "@/features/nhl/utils/links";
import {
	knownVersion,
	usablePrediction,
} from "@/features/nhl/utils/predictions";

export interface TeamForm {
	wins: number;
	losses: number;
	ot_losses: number;
	last_five: ("W" | "L")[];
	rolling_games?: number;
	rolling_win_pct: number | null;
	rolling_goal_diff: number | null;
	as_of: string;
}

export interface DailyForecast {
	game_id: string;
	forecast_date: string;
	predicted_at: string;
	scheduled_start: string;
	model_version: string | null;
	home_win_probability: number;
	away_win_probability: number;
	feature_snapshot: { home?: TeamForm; away?: TeamForm } | null;
}

export function matchesStart(row: DailyForecast, start: string) {
	return Date.parse(row.scheduled_start) === Date.parse(start);
}

// The rolling sample may span two seasons. The public projection may
// omit its size, so only display counts for a known full window.
export function hasFullWindow(team?: TeamForm) {
	if (!team) return false;
	return (
		team.wins + team.losses + team.ot_losses >= 10 &&
		(team.rolling_games == null || team.rolling_games === 10)
	);
}

export function rollingWins(team: TeamForm | undefined, counts: boolean) {
	const rate = team?.rolling_win_pct;
	if (
		rate == null ||
		!Number.isFinite(rate) ||
		rate < 0 ||
		rate > 1 ||
		team?.rolling_games === 0
	)
		return "—";
	return counts
		? String(Math.round(rate * 10))
		: `${Number((rate * 100).toFixed(1))}%`;
}

// A daily observation and the tracker's estimates are independent. A
// schedule correction doesn't invalidate a later game-day estimate.
export function gameDayEstimate(
	detail: GameDetail,
	start: string,
	latest?: DailyForecast,
): Prediction | undefined {
	const day = nhlDate(start);
	const since =
		latest && matchesStart(latest, start)
			? Date.parse(latest.predicted_at)
			: -Infinity;
	return [detail.closing, detail.pregame]
		.filter((row): row is Prediction => {
			if (
				!row?.predicted_at ||
				(row.prediction_stage === "closing" && row.prediction_source !== "live")
			)
				return false;
			const at = Date.parse(row.predicted_at);
			return (
				at > since &&
				at < Date.parse(start) &&
				nhlDate(row.predicted_at) === day
			);
		})
		.sort(
			(a, b) =>
				Date.parse(b.predicted_at ?? "") - Date.parse(a.predicted_at ?? ""),
		)[0];
}

const HOUR = 3_600_000;
// Count back from the next midnight so the morning after a DST change
// is still 6 a.m. Eastern. Today's immutable row needs no more polling.
function morning(day: string) {
	return Date.parse(nhlDayBounds(day).end) + 1 - 18 * HOUR;
}

export function forecastDelay(latest: string | undefined, now = Date.now()) {
	const today = nhlDate(new Date(now));
	const publication = morning(today);
	if (latest !== today && now < publication) return publication - now;
	if (latest !== today && now < publication + 4 * HOUR) return 30 * 60_000;
	return morning(shiftNhlDate(today, 1)) - now;
}

export function overdueForecast(latest: string, now = Date.now()) {
	const today = nhlDate(new Date(now));
	return (
		latest < today &&
		(latest < shiftNhlDate(today, -1) || now >= morning(today) + 4 * HOUR)
	);
}

export function dailyForecasts(rows: DailyForecast[], gameId: number) {
	const byDate = new Map<string, DailyForecast>();
	for (const row of rows) {
		if (
			String(row?.game_id) !== String(gameId) ||
			!isNhlDate(row.forecast_date) ||
			!(Date.parse(row.predicted_at) < Date.parse(row.scheduled_start)) ||
			!usablePrediction(row)
		)
			continue;
		const previous = byDate.get(row.forecast_date);
		if (
			!previous ||
			Date.parse(previous.predicted_at) < Date.parse(row.predicted_at)
		)
			byDate.set(row.forecast_date, row);
	}
	return Array.from(byDate.values()).sort((a, b) =>
		a.forecast_date.localeCompare(b.forecast_date),
	);
}

export function forecastWindow(rows: DailyForecast[], all: boolean) {
	const latest = rows.at(-1);
	if (!latest || all) return rows;
	const start = shiftNhlDate(latest.forecast_date, -6);
	return rows.filter((row) => row.forecast_date >= start);
}

/** Whether one recorded version made both. A missing version matches nothing. */
function sameModel(a: DailyForecast, b: DailyForecast) {
	const version = knownVersion(a);
	return version !== null && version === knownVersion(b);
}

const sameStart = (a: DailyForecast, b: DailyForecast) =>
	matchesStart(a, b.scheduled_start);

/** The first of the unbroken run that ends at `index`, by one model for one
 * start time, or null if its version is missing. A change is only ever
 * measured inside a run. */
export function comparisonStart(rows: DailyForecast[], index: number) {
	if (!knownVersion(rows[index])) return null;
	let start = index;
	while (
		start > 0 &&
		sameModel(rows[start - 1], rows[start]) &&
		sameStart(rows[start - 1], rows[start])
	)
		start--;
	return start;
}

/** Who made the forecasts, in order. A version that comes back is listed
 * again. `shape` counts the versions, and is null for a missing one. */
export function forecastModels(rows: DailyForecast[]) {
	const versions: string[] = [];
	const runs: {
		version: string | null;
		shape: number | null;
		first: string;
		last: string;
	}[] = [];
	for (const row of rows) {
		const version = knownVersion(row);
		const run = runs.at(-1);
		if (run && run.version === version) {
			run.last = row.forecast_date;
			continue;
		}
		if (version && !versions.includes(version)) versions.push(version);
		runs.push({
			version,
			shape: version ? versions.indexOf(version) : null,
			first: row.forecast_date,
			last: row.forecast_date,
		});
	}
	return { versions, runs };
}

// Space observations by calendar day (including DST), and start a new line
// after a gap, another model or a reschedule. The slider steps through observations only.
export function forecastPlot(rows: DailyForecast[]) {
	const times = rows.map((row) => Date.parse(row.forecast_date));
	const span = times[times.length - 1] - times[0];
	const values = rows.map((row) => row.away_win_probability * 100);
	const low = Math.max(
		0,
		Math.min(40, Math.floor((Math.min(...values) - 2) / 10) * 10),
	);
	const high = Math.min(
		100,
		Math.max(60, Math.ceil((Math.max(...values) + 2) / 10) * 10),
	);
	const y = (value: number) => (100 * (high - value)) / (high - low);
	const points = values.map((value, i) => ({
		x: span ? (100 * (times[i] - times[0])) / span : 50,
		y: y(value),
		gap: i > 0 && times[i] - times[i - 1] > 86_400_000,
		split: i > 0 && !sameModel(rows[i - 1], rows[i]),
		// Only two recorded versions can show that the model changed.
		changed:
			i > 0 &&
			!!knownVersion(rows[i - 1]) &&
			!!knownVersion(rows[i]) &&
			!sameModel(rows[i - 1], rows[i]),
		// A reschedule is its own kind of break, whoever made the forecasts.
		moved: i > 0 && !sameStart(rows[i - 1], rows[i]),
	}));
	const segments: (typeof points)[] = [];
	for (const point of points) {
		if (!segments.length || point.gap || point.split || point.moved)
			segments.push([]);
		segments[segments.length - 1].push(point);
	}
	return {
		points,
		segments,
		ticks: [high, 50, low].map((value) => ({ value, y: y(value) })),
	};
}
