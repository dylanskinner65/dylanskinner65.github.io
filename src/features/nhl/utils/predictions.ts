import type { GameDetail, GameOdds, Prediction } from "@/features/nhl/types";

function timestamp(value: string | null) {
	const ms = Date.parse(value ?? "");
	return Number.isFinite(ms) ? ms : -Infinity;
}

// Older snapshots have no quote ID. Match their stage, but never substitute
// another market for a tracker prediction that names a specific quote.
export function comparisonModel(detail: GameDetail, odds: GameOdds | null) {
	if (!odds) return detail.pregame;
	const model = odds.is_closing ? detail.closing : detail.pregame;
	if (odds.is_closing && model?.prediction_source !== "live") return null;
	if (model?.odds_id != null && model.odds_id !== odds.id) return null;
	return model;
}

export function usableOdds(row: GameOdds) {
	return (
		row.is_placeholder !== true &&
		!!row.bookmaker?.trim() &&
		!/defaultbookmaker|fallback|mock|placeholder/i.test(row.bookmaker) &&
		typeof row.is_closing === "boolean" &&
		[row.home_moneyline, row.away_moneyline].every(
			(price) => Number.isFinite(price) && price > 1,
		)
	);
}

export function selectOdds(rows: GameOdds[], detail?: GameDetail) {
	const paired = (row: GameOdds) =>
		Number(!!detail && !!comparisonModel(detail, row));
	return (
		rows
			.filter(usableOdds)
			.sort(
				(a, b) =>
					paired(b) - paired(a) ||
					Number(b.is_closing) - Number(a.is_closing) ||
					timestamp(b.captured_at) - timestamp(a.captured_at) ||
					b.id - a.id,
			)[0] ?? null
	);
}

// Rows from before versions were tracked. None of these names one model, so
// two of them never show that the same model made both forecasts.
const UNNAMED = /^(unknown|unversioned|legacy|none|null|undefined|n\/?a)?$/i;

/** The exact version recorded with a forecast, or null if none was. */
export function knownVersion(row: Pick<Prediction, "model_version">) {
	const version = row.model_version;
	return typeof version === "string" && !UNNAMED.test(version.trim())
		? version
		: null;
}

export function usablePrediction(
	row: Pick<
		Prediction,
		| "model_version"
		| "prediction_source"
		| "home_win_probability"
		| "away_win_probability"
	>,
) {
	const { home_win_probability: home, away_win_probability: away } = row;
	return (
		(row.prediction_source == null || row.prediction_source === "live") &&
		!/mock|placeholder|fallback|backfill/i.test(row.model_version ?? "") &&
		[home, away].every(
			(prob) => Number.isFinite(prob) && prob >= 0 && prob <= 1,
		) &&
		Math.abs(home + away - 1) < 0.00001
	);
}

/** event_count is a one-based position in a potentially different revision of the feed. */
export function indexPredictions(
	rows: Prediction[],
	plays: { eventId: number }[],
) {
	const positions = new Map(plays.map((play, i) => [play.eventId, i]));
	const snapshots = new Map<number, Prediction>();
	let pregame: Prediction | null = null;
	let closing: Prediction | null = null;
	for (const row of rows
		.filter(usablePrediction)
		.sort(
			(a, b) =>
				Number(b.prediction_source === "live") -
					Number(a.prediction_source === "live") ||
				Number(b.event_id != null) - Number(a.event_id != null) ||
				timestamp(b.predicted_at) - timestamp(a.predicted_at) ||
				b.id.localeCompare(a.id),
		)) {
		if (row.prediction_stage === "pregame") pregame ??= row;
		if (row.prediction_stage === "closing") closing ??= row;
		if (row.prediction_stage !== "in_game") continue;
		// A removed event must never be reassigned to its old position.
		const index =
			row.event_id != null ? positions.get(row.event_id) : row.event_count - 1;
		if (
			index == null ||
			!Number.isInteger(index) ||
			index < 0 ||
			index >= plays.length
		)
			continue;
		if (!snapshots.has(index)) snapshots.set(index, row);
	}
	return { pregame, closing, snapshots };
}
