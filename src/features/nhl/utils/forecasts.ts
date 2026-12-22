import { isNhlDate, shiftNhlDate } from "@/features/nhl/utils/links";
import { usablePrediction } from "@/features/nhl/utils/predictions";

export interface TeamForm {
	wins: number;
	losses: number;
	ot_losses: number;
	last_five: ("W" | "L")[];
	rolling_win_pct: number | null;
	rolling_goal_diff: number | null;
	as_of: string;
}

export interface DailyForecast {
	game_id: string;
	forecast_date: string;
	predicted_at: string;
	scheduled_start: string;
	model_version: string;
	home_win_probability: number;
	away_win_probability: number;
	feature_snapshot: { home?: TeamForm; away?: TeamForm } | null;
}

export function matchesStart(row: DailyForecast, start: string) {
	return Date.parse(row.scheduled_start) === Date.parse(start);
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

// Space observations by calendar day (including DST), and start a new line
// after a gap. The slider steps through observations only.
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
	}));
	const segments: (typeof points)[] = [];
	for (const point of points) {
		if (!segments.length || point.gap) segments.push([]);
		segments[segments.length - 1].push(point);
	}
	return {
		points,
		segments,
		ticks: [high, 50, low].map((value) => ({ value, y: y(value) })),
	};
}
