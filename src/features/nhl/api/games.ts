import type { SupabaseClient } from "@supabase/supabase-js";
import type { Game, GameDetail, GameOdds } from "@/features/nhl/types";
import { isNhlDate, nhlDate, nhlDayBounds } from "@/features/nhl/utils/links";
import { normalizeDetail, normalizeGame } from "@/features/nhl/utils/normalize";
import { selectOdds } from "@/features/nhl/utils/predictions";

export interface LinkedGame {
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

/** Actual game days only. Needed for finding games on either side of an empty day. */
export async function loadGameDates(
	supabase: SupabaseClient,
	signal: AbortSignal,
): Promise<string[]> {
	const rows = await allRows((from, to) =>
		supabase
			.from("games")
			.select("game_date", { count: "exact" })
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

	return (dbGames ?? []).map(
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
	const { game, feed } = normalizeGame(gameRow);
	const date =
		feed.gameDate && isNhlDate(feed.gameDate)
			? feed.gameDate
			: nhlDate(gameRow.game_date);
	return {
		game,
		date,
		detail: normalizeDetail(game, feed, predictions),
		odds: selectOdds(lines ?? []),
	};
}
