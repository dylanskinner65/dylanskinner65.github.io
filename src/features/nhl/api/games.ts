import type { SupabaseClient } from "@supabase/supabase-js";
import type {
	Game,
	GameDetail,
	GameOdds,
	Prediction,
} from "@/features/nhl/types";
import { type CalendarDay, monthStart } from "@/features/nhl/utils/calendar";
import { nearbyDays } from "@/features/nhl/utils/dates";
import {
	type DailyForecast,
	dailyForecasts,
} from "@/features/nhl/utils/forecasts";
import { isNhlDate, nhlDate, nhlDayBounds } from "@/features/nhl/utils/links";
import { isListed, scheduleException } from "@/features/nhl/utils/matchup";
import { normalizeDetail, normalizeGame } from "@/features/nhl/utils/normalize";
import { isFinal, isPregame } from "@/features/nhl/utils/plays";
import {
	selectOdds,
	usableOdds,
	usablePrediction,
} from "@/features/nhl/utils/predictions";

type GameRow = Parameters<typeof normalizeGame>[0];

interface Snapshot {
	history_revision: string;
	prediction_revision: string;
	odds_revision: string;
	play_by_play: GameRow["play_by_play"];
	predictions: Prediction[];
	odds: GameOdds[];
}

interface Patch extends Partial<Snapshot> {
	game: Omit<GameRow, "play_by_play">;
	clock: Game["clock"];
	predictions_mode?: "replace" | "append";
}

export interface LinkedGame {
	snapshot?: Snapshot;
	game: Game;
	/** NHL (US Eastern) calendar date the game belongs to. */
	date: string;
	detail: GameDetail;
	odds: GameOdds | null;
}

// PostgREST can cap a range below its requested size. Advance by the actual
// response length and use Content-Range to distinguish a cap from the last page.
async function allRows<T>(
	fetchPage: (
		from: number,
		to: number,
	) => PromiseLike<{
		data: T[] | null;
		error: unknown;
		count: number | null;
	}>,
): Promise<T[]> {
	const rows: T[] = [];
	const size = 1000;
	for (;;) {
		const { data, error, count } = await fetchPage(
			rows.length,
			rows.length + size - 1,
		);
		if (error) throw error;
		if (!data?.length) break;
		rows.push(...data);
		if (count == null ? data.length < size : rows.length >= count) break;
	}
	return rows;
}

const missingUntil = new WeakMap<SupabaseClient, Map<string, number>>();

// A missing function during rollout is safe to bypass. Surface permission,
// network and database errors instead of silently switching data sources.
async function rpc<T>(
	db: SupabaseClient,
	name: string,
	args: Record<string, string | null>,
	signal: AbortSignal,
) {
	signal.throwIfAborted();
	const missing = missingUntil.get(db) ?? new Map<string, number>();
	if ((missing.get(name) ?? 0) > Date.now()) return undefined;
	const { data, error } = await db.rpc(name, args).abortSignal(signal);
	signal.throwIfAborted();
	if (error?.code === "PGRST202") {
		missing.set(name, Date.now() + 60_000);
		missingUntil.set(db, missing);
		return undefined;
	}
	if (error) throw error;
	return data as T;
}

export async function loadCalendar(
	db: SupabaseClient,
	day: string,
	signal: AbortSignal,
) {
	const month = monthStart(day);
	const rows = await rpc<CalendarDay[]>(
		db,
		"nhl_calendar",
		{ p_month: month },
		signal,
	);
	// Older deployments have no coverage metadata. Keep the independent
	// slate query usable, without falling back to a season-wide table scan.
	if (rows === undefined) return null;
	const days: Record<string, CalendarDay> = {};
	for (const row of rows) {
		if (
			!row ||
			!isNhlDate(row.day) ||
			monthStart(row.day) !== month ||
			(row.game_count !== null &&
				(!Number.isSafeInteger(row.game_count) || row.game_count < 0))
		)
			continue;
		days[row.day] = row;
	}
	return days;
}

export async function loadForecasts(
	db: SupabaseClient,
	gameId: number,
	signal: AbortSignal,
) {
	const rows = await rpc<DailyForecast[]>(
		db,
		"nhl_forecasts",
		{ p_game_id: String(gameId) },
		signal,
	);
	// Distinguish a server awaiting migration from a game with no forecasts.
	return rows === undefined ? null : dailyForecasts(rows, gameId);
}

function dayArgs(day: string) {
	const { start, end } = nhlDayBounds(day);
	return { p_start: start, p_end: end };
}

export function sameGap(days: string[], source: string, target: string) {
	const { previous, next } = nearbyDays(days, source);
	return (!previous || previous < target) && (!next || target < next);
}

export async function loadNearbyDates(
	db: SupabaseClient,
	day: string,
	signal: AbortSignal,
) {
	const rows = await rpc<{ game_date: string }[]>(
		db,
		"nhl_nearby_dates",
		dayArgs(day),
		signal,
	);
	if (rows === undefined) return loadGameDates(db, signal);
	return rows.map((row) => nhlDate(row.game_date)).sort();
}

/** Actual game days only. Needed for finding games on either side of an empty day. */
export async function loadGameDates(
	supabase: SupabaseClient,
	signal: AbortSignal,
): Promise<string[]> {
	const rows = await allRows((from, to) =>
		supabase
			.from("games")
			.select("game_date", { count: "exact" })
			.not("status", "in", "(cancelled,unconfirmed)")
			.order("game_date")
			.order("id")
			.range(from, to)
			.abortSignal(signal),
	);
	const dates = new Set<string>();
	for (const row of rows) if (row.game_date) dates.add(nhlDate(row.game_date));
	return Array.from(dates).sort();
}

// The Supabase type parser doesn't model negative JSON array indexes.
type Feed = ReturnType<typeof normalizeGame>["feed"];
type SlateRow = Omit<Parameters<typeof normalizeGame>[0], "play_by_play"> &
	Pick<
		Feed,
		"homeTeam" | "awayTeam" | "venue" | "clock" | "periodDescriptor"
	> & {
		lastPeriod?: Feed["periodDescriptor"];
	};

/** Keep the feed's team branding, clock and OT/SO fallback without fetching plays or rosters. */
export async function loadSlate(
	supabase: SupabaseClient,
	dateStr: string,
	signal: AbortSignal,
): Promise<Game[]> {
	const dbGames = await rpc<SlateRow[]>(
		supabase,
		"nhl_schedule",
		dayArgs(dateStr),
		signal,
	);
	return normalizeSlate(
		dbGames === undefined
			? await legacySlate(supabase, dateStr, signal)
			: dbGames,
	);
}

async function legacySlate(
	supabase: SupabaseClient,
	dateStr: string,
	signal: AbortSignal,
) {
	const bounds = nhlDayBounds(dateStr);
	const { data: dbGames, error } = await supabase
		.from("games")
		.select(
			`id, game_date, status, home_team, away_team, home_score, away_score,
			homeTeam:play_by_play->homeTeam, awayTeam:play_by_play->awayTeam,
			venue:play_by_play->venue, clock:play_by_play->clock,
			periodDescriptor:play_by_play->periodDescriptor,
			lastPeriod:play_by_play->plays->-1->periodDescriptor`,
		)
		.gte("game_date", bounds.start)
		.lte("game_date", bounds.end)
		.order("game_date")
		.order("id")
		.abortSignal(signal)
		.overrideTypes<SlateRow[], { merge: false }>();
	if (error) throw error;

	return dbGames ?? [];
}

function normalizeSlate(rows: SlateRow[]) {
	return rows.filter(isListed).map(
		(row) =>
			normalizeGame({
				...row,
				play_by_play: {
					homeTeam: row.homeTeam,
					awayTeam: row.awayTeam,
					venue: row.venue,
					clock: row.clock,
					periodDescriptor: row.periodDescriptor ?? row.lastPeriod,
				},
			}).game,
	);
}

/** One game with its win-probability trajectory and odds; null when the id is unknown. */
export async function loadGame(
	supabase: SupabaseClient,
	gameId: number,
	signal: AbortSignal,
	previous?: LinkedGame | null,
): Promise<LinkedGame | null> {
	// Only a result committed by React Query can supply a base. A cancelled
	// request never advances the revisions of the next poll.
	const base =
		previous?.game.game_id === gameId && !isFinal(previous.game)
			? previous.snapshot
			: undefined;
	const read = (cached?: Snapshot) =>
		rpc<Patch | null>(
			supabase,
			"nhl_game_snapshot",
			{
				p_game_id: String(gameId),
				p_history_revision: cached?.history_revision ?? null,
				p_prediction_revision: cached?.prediction_revision ?? null,
				p_odds_revision: cached?.odds_revision ?? null,
			},
			signal,
		);
	const patch = await read(base);
	if (patch === null) return null;
	if (patch !== undefined) {
		const complete =
			patch.play_by_play !== undefined &&
			patch.odds !== undefined &&
			patch.predictions_mode === "replace";
		const merged = mergeSnapshot(gameId, patch, complete ? undefined : base);
		if (merged && (complete || !isFinal(merged.game))) return merged;
		// At final or after a broken delta, reconcile every resource together.
		if (!base) throw new Error("Incomplete NHL snapshot");
		const full = await read();
		if (full === null) return null;
		if (full !== undefined) {
			const result = mergeSnapshot(gameId, full);
			if (!result) throw new Error("Incomplete NHL snapshot");
			return result;
		}
	}
	return legacyGame(supabase, gameId, signal);
}

function mergeSnapshot(
	gameId: number,
	patch: Patch,
	base?: Snapshot,
): LinkedGame | undefined {
	const {
		game: row,
		clock,
		history_revision,
		prediction_revision,
		odds_revision,
		predictions_mode: mode,
	} = patch;
	if (
		String(row?.id) !== String(gameId) ||
		typeof row?.status !== "string" ||
		typeof row.game_date !== "string" ||
		clock === undefined ||
		typeof history_revision !== "string" ||
		typeof prediction_revision !== "string" ||
		typeof odds_revision !== "string"
	)
		return;
	const play_by_play =
		patch.play_by_play === undefined &&
		history_revision === base?.history_revision
			? base.play_by_play
			: patch.play_by_play;
	const odds =
		patch.odds === undefined && odds_revision === base?.odds_revision
			? base.odds
			: patch.odds;
	const wrongGame = (item: object) =>
		!item ||
		typeof item !== "object" ||
		("game_id" in item && String(item.game_id) !== String(gameId));
	if (
		play_by_play === undefined ||
		!Array.isArray(odds) ||
		odds.some(wrongGame)
	)
		return;
	let predictions: Prediction[];
	if (patch.predictions === undefined) {
		if (mode !== undefined || prediction_revision !== base?.prediction_revision)
			return;
		predictions = base.predictions;
	} else {
		if (
			!Array.isArray(patch.predictions) ||
			patch.predictions.some(
				(row) => wrongGame(row) || typeof row.id !== "string",
			)
		)
			return;
		if (mode === "replace") predictions = patch.predictions;
		else if (mode === "append" && base) {
			// indexPredictions ranks by source, event, predicted_at and id, including
			// late inserts. Deduplicate replayed rows before applying those rules.
			const rows = new Map(base.predictions.map((row) => [row.id, row]));
			for (const prediction of patch.predictions)
				rows.set(prediction.id, prediction);
			predictions = Array.from(rows.values());
		} else return;
	}
	const snapshot = {
		history_revision,
		prediction_revision,
		odds_revision,
		play_by_play,
		predictions,
		odds,
	};
	const result = linkedGame({ ...row, play_by_play }, predictions, odds);
	result.game.clock = clock;
	return { ...result, snapshot };
}

async function legacyGame(
	supabase: SupabaseClient,
	gameId: number,
	signal: AbortSignal,
): Promise<LinkedGame | null> {
	const { data: gameRow, error: gameError } = await supabase
		.from("games")
		.select(
			"id, game_date, status, home_team, away_team, home_score, away_score, play_by_play",
		)
		.eq("id", String(gameId))
		.abortSignal(signal)
		.maybeSingle();

	if (gameError) throw gameError;
	if (!gameRow) return null;

	// Read optional prediction_source, event_id and is_placeholder when deployed.
	// Naming these columns explicitly would break older installations.
	const [predictions, { data: lines }] = await Promise.all([
		allRows((from, to) =>
			supabase
				.from("predictions")
				.select("*", { count: "exact" })
				.eq("game_id", String(gameId))
				.in("prediction_stage", ["pregame", "closing", "in_game"])
				.order("predicted_at")
				.order("id")
				.range(from, to)
				.abortSignal(signal),
		),
		supabase
			.from("game_odds")
			.select("*")
			.eq("game_id", String(gameId))
			.abortSignal(signal),
	]);
	return linkedGame(gameRow, predictions, lines ?? []);
}

function linkedGame(
	gameRow: GameRow,
	predictions: Prediction[],
	lines: GameOdds[],
): LinkedGame {
	const { game, feed } = normalizeGame(gameRow);
	// A reschedule updates game_date independently of an empty pregame
	// feed. A played game's official date can still span midnight.
	const date =
		feed.plays?.length && feed.gameDate && isNhlDate(feed.gameDate)
			? feed.gameDate
			: nhlDate(gameRow.game_date);

	// A move leaves the previous day's captures in the same snapshot. Scope
	// both stages together before ranking, even if only one resource changed.
	// In-game events may cross midnight and are always aligned by the feed.
	const sameDay = (at: string | null) =>
		at && Number.isFinite(Date.parse(at)) && nhlDate(at) === date;
	const dayLines = lines.filter((row) => sameDay(row.captured_at));
	const dayRows = predictions.filter(
		(row) => row.prediction_stage === "in_game" || sameDay(row.predicted_at),
	);
	const upcoming = isPregame(game) && !feed.plays?.length;
	// Historical games can predate timestamped captures. Only fall back as
	// a unit when neither the market nor the model has usable game-day data.
	const historical =
		!upcoming &&
		!dayLines.some(usableOdds) &&
		!dayRows.some(
			(row) => row.prediction_stage !== "in_game" && usablePrediction(row),
		);
	const detail = normalizeDetail(
		game,
		feed,
		historical ? predictions : dayRows,
	);
	const odds = scheduleException(game)
		? null
		: selectOdds(historical ? lines : dayLines, upcoming ? undefined : detail);
	return { game, date, detail, odds };
}
