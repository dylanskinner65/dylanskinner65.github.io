import type { SupabaseClient } from "@supabase/supabase-js";

export const checkpoints = [
	{
		id: "pregame",
		label: "Pregame",
		detail: "The first prediction from daily setup before the scheduled start.",
	},
	{
		id: "closing",
		label: "Closing",
		detail:
			"The tracker’s first forecast before the scheduled start. Odds can still change before puck drop.",
	},
	{
		id: "intermission_1",
		label: "First intermission",
		detail: "The first confirmed observation at the end of the first period.",
	},
	{
		id: "intermission_2",
		label: "Second intermission",
		detail: "The first confirmed observation at the end of the second period.",
	},
	{
		id: "late_5",
		label: "Five minutes left",
		detail:
			"The last live prediction with 6:00 to 5:00 left in regulation, including both endpoints.",
	},
] as const;

export interface Scores {
	n: number;
	accuracy: number;
	accuracy_low: number;
	accuracy_high: number;
	brier: number;
	log_loss: number;
}

export interface CalibrationBin {
	bin: number;
	n: number;
	predicted: number;
	observed: number;
	low: number;
	high: number;
}

export interface PerformanceRow {
	model_version: string;
	checkpoint: (typeof checkpoints)[number]["id"];
	month: string;
	updated_at: string;
	model: Scores;
	baseline: Scores;
	paired_model: Scores | null;
	bookmaker: Scores | null;
	calibration: CalibrationBin[];
}

export const limited = (n: number) => n < 30;
export const percent = (rate: number) => `${(rate * 100).toFixed(1)}%`;
export const monthLabel = (month: string) =>
	month === "all"
		? "All months"
		: new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", {
				month: "short",
				year: "numeric",
				timeZone: "UTC",
			});

function modelVersions(rows: { model_version: string }[]) {
	return [...new Set(rows.map((row) => row.model_version))].sort((a, b) =>
		b.localeCompare(a, "en", { numeric: true }),
	);
}

export function selectResults(rows: PerformanceRow[], params: URLSearchParams) {
	const versions = modelVersions(rows);
	const version = params.get("version") ?? versions[0];
	const versionRows = rows.filter((row) => row.model_version === version);
	const month = params.get("month") ?? "all";
	const available = new Set(
		versionRows
			.filter((row) => row.month === month)
			.map((row) => row.checkpoint),
	);
	const firstAvailable = checkpoints.find((c) => available.has(c.id));
	const checkpoint =
		checkpoints.find((c) => c.id === params.get("checkpoint")) ??
		firstAvailable ??
		checkpoints[0];
	const months = [
		...new Set(versionRows.map((row) => row.month).filter((m) => m !== "all")),
	]
		.sort()
		.reverse();
	const series = versionRows.filter((row) => row.checkpoint === checkpoint.id);
	return {
		version,
		versions,
		available,
		firstAvailable,
		checkpoint,
		month,
		months,
		/** The link names a version with no published results. */
		unscored: !!params.get("version")?.trim() && !versions.includes(version),
		invalid:
			!versions.includes(version) ||
			(params.has("checkpoint") &&
				params.get("checkpoint") !== checkpoint.id) ||
			(month !== "all" && !months.includes(month)),
		selected: series.find((row) => row.month === month),
		trend: series
			.filter((row) => row.month !== "all")
			.sort((a, b) => a.month.localeCompare(b.month)),
	};
}

// Supabase's JSON columns have no nested schema. Reject an incompatible
// response before a malformed score or mismatched sample reaches the charts.
function rate(value: number) {
	return Number.isFinite(value) && value >= 0 && value <= 1;
}

function validScores(scores: Scores | null): scores is Scores {
	return (
		!!scores &&
		Number.isInteger(scores.n) &&
		scores.n > 0 &&
		[
			scores.accuracy,
			scores.accuracy_low,
			scores.accuracy_high,
			scores.brier,
		].every(rate) &&
		Number.isFinite(scores.log_loss) &&
		scores.log_loss >= 0
	);
}

function validCalibration(calibration: CalibrationBin[], n: number) {
	return (
		Array.isArray(calibration) &&
		calibration.every(
			(bin) =>
				!!bin &&
				Number.isInteger(bin.bin) &&
				bin.bin >= 0 &&
				bin.bin <= 9 &&
				Number.isInteger(bin.n) &&
				bin.n > 0 &&
				[bin.predicted, bin.observed, bin.low, bin.high].every(rate),
		) &&
		calibration.reduce((sum, bin) => sum + bin.n, 0) === n &&
		new Set(calibration.map((bin) => bin.bin)).size === calibration.length
	);
}

function validRow(row: PerformanceRow) {
	const { model, baseline, paired_model, bookmaker, calibration } = row;
	return (
		typeof row.model_version === "string" &&
		row.model_version.trim().length > 0 &&
		checkpoints.some((c) => c.id === row.checkpoint) &&
		(row.month === "all" || /^\d{4}-(0[1-9]|1[0-2])$/.test(row.month)) &&
		Number.isFinite(Date.parse(row.updated_at)) &&
		validScores(model) &&
		validScores(baseline) &&
		model.n === baseline.n &&
		((paired_model === null && bookmaker === null) ||
			(validScores(paired_model) &&
				validScores(bookmaker) &&
				paired_model.n === bookmaker.n &&
				paired_model.n <= model.n)) &&
		validCalibration(calibration, model.n)
	);
}

// A partial response could make a whole checkpoint look empty. Read past
// PostgREST's row cap in primary key order as the history grows.
export async function loadPerformance(
	client: SupabaseClient,
	signal: AbortSignal,
) {
	const rows: PerformanceRow[] = [];
	while (true) {
		const { data, error, count } = await client
			.from("prediction_performance")
			.select("*", { count: "exact" })
			.order("model_version")
			.order("checkpoint")
			.order("month")
			.range(rows.length, rows.length + 999)
			.abortSignal(signal)
			.returns<PerformanceRow[]>();
		if (error) throw error;
		if (!data || (!data.length && count && count > rows.length))
			throw new Error("Incomplete performance results");
		if (!data.every(validRow)) throw new Error("Invalid performance results");
		// A nightly refresh replaces every row in one transaction. Never mix
		// pages from different refreshes when reading past the API row cap.
		if (rows.length && rows[0].updated_at !== data[0]?.updated_at)
			throw new Error("Performance results refreshed while reading");
		rows.push(...data);
		if (count === null || rows.length >= count) return rows;
	}
}

const horizons = [
	{ id: "30d", label: "30 days" },
	{ id: "14d", label: "14 days" },
	{ id: "7d", label: "7 days" },
	{ id: "3d", label: "3 days" },
	{ id: "1d", label: "1 day" },
	{ id: "pregame", label: "Pregame" },
	{ id: "closing", label: "Closing" },
] as const;

export type Horizon = (typeof horizons)[number]["id"];
export interface ForecastRow {
	updated_at?: string;
	model_version: string;
	horizon: Horizon;
	model: Scores;
	calibration: CalibrationBin[];
	paired_model_calibration?: CalibrationBin[] | null;
	paired_closing_calibration?: CalibrationBin[] | null;
	paired_model: Scores | null;
	paired_closing: Scores | null;
}

// Rank coverage only for the default selection. A game can contribute at
// several horizons, so these totals are never displayed as distinct games.
function forecastVersions(rows: ForecastRow[]) {
	return modelVersions(rows)
		.map((version) => {
			const group = rows.filter((row) => row.model_version === version);
			let matchedDaily = 0;
			let observations = 0;
			for (const row of group) {
				if (row.horizon !== "closing" && row.horizon !== "pregame")
					matchedDaily += row.paired_model?.n ?? 0;
				observations += row.model.n;
			}
			return { version, matchedDaily, horizons: group.length, observations };
		})
		.sort(
			(a, b) =>
				b.matchedDaily - a.matchedDaily ||
				b.horizons - a.horizons ||
				b.observations - a.observations,
		)
		.map(({ version }) => version);
}

export function selectForecasts(
	rows: ForecastRow[],
	requestedVersion?: string,
	horizon?: Horizon,
) {
	const versions = forecastVersions(rows);
	// Only a reader who hasn't asked for a version gets the default. Another
	// version's scores must never stand in for the one they asked for.
	const version = requestedVersion || versions[0];
	const series = horizons.map(({ id, label }) => ({
		id,
		label,
		row: rows.find(
			(row) => row.model_version === version && row.horizon === id,
		),
	}));
	const selected =
		series.find((item) => item.id === horizon && item.row) ??
		series.find((item) => item.row?.paired_model && item.id !== "closing") ??
		series.find((item) => item.row);
	return {
		versions,
		version,
		series,
		selected,
		unscored: !!version && !versions.includes(version),
	};
}

function knownHorizon(value: string): value is Horizon {
	return horizons.some((h) => h.id === value);
}

function validForecast(row: ForecastRow) {
	const { model, paired_model, paired_closing } = row;
	return (
		typeof row.model_version === "string" &&
		row.model_version.trim().length > 0 &&
		(row.updated_at === undefined ||
			(typeof row.updated_at === "string" &&
				/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(row.updated_at) &&
				Number.isFinite(Date.parse(row.updated_at)))) &&
		validScores(model) &&
		validCalibration(row.calibration, model.n) &&
		((row.paired_model_calibration == null &&
			row.paired_closing_calibration == null) ||
			(paired_model &&
				paired_closing &&
				row.paired_model_calibration &&
				row.paired_closing_calibration &&
				validCalibration(row.paired_model_calibration, paired_model.n) &&
				validCalibration(row.paired_closing_calibration, paired_closing.n))) &&
		((paired_model === null && paired_closing === null) ||
			(validScores(paired_model) &&
				validScores(paired_closing) &&
				paired_model.n === paired_closing.n &&
				paired_model.n <= model.n))
	);
}

// The checkpoint-style response puts calibration beside the scores.
// Also accept an RPC that includes it directly in the model block.
type ForecastResponse = Omit<
	ForecastRow,
	"model" | "calibration" | "horizon"
> & {
	horizon: string;
	model: Scores & { calibration?: CalibrationBin[] };
	calibration?: CalibrationBin[];
};

export async function loadForecasts(
	client: SupabaseClient,
	signal: AbortSignal,
) {
	const { data, error } = await client
		.rpc("nhl_forecast_performance")
		.abortSignal(signal)
		.returns<ForecastResponse[]>();
	if (error) throw error;
	if (!Array.isArray(data)) throw new Error("Invalid forecast results");
	const seen = new Set<string>();
	const rows: ForecastRow[] = [];
	for (const item of data) {
		if (typeof item?.horizon !== "string" || !item.horizon.trim())
			throw new Error("Invalid forecast results");
		// A newer RPC can publish additional horizons before the UI supports them.
		if (!knownHorizon(item.horizon)) continue;
		const row = {
			...item,
			horizon: item.horizon,
			calibration: item.calibration ?? item.model?.calibration ?? [],
		};
		const key = JSON.stringify([row.model_version, row.horizon]);
		if (seen.has(key) || !validForecast(row))
			throw new Error("Invalid forecast results");
		seen.add(key);
		rows.push(row);
	}
	return rows;
}
