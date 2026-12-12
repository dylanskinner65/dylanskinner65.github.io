import type { SupabaseClient } from "@supabase/supabase-js";
import type { Game, GameDetail, GameOdds } from "@/features/nhl/types";
import {
	isNhlDate,
	nhlDate,
	nhlDayBounds,
	shiftNhlDate,
} from "@/features/nhl/utils/links";
import { normalizeDetail, normalizeGame } from "@/features/nhl/utils/normalize";
import { selectOdds } from "@/features/nhl/utils/predictions";

export interface LinkedGame {
	game: Game;
	/** NHL (US Eastern) calendar date the game belongs to. */
	date: string;
	detail: GameDetail;
	odds: GameOdds | null;
}

/** Every NHL date that has games, always including yesterday and today. */
export async function loadGameDates(
	supabase: SupabaseClient,
): Promise<string[]> {
	const today = nhlDate();
	const dates = new Set([shiftNhlDate(today, -1), today]);
	const { data, error } = await supabase
		.from("games")
		.select("game_date")
		.order("game_date", { ascending: true });
	if (error) throw error;
	for (const row of data ?? []) {
		if (row.game_date) dates.add(nhlDate(row.game_date));
	}
	return Array.from(dates).sort();
}

/** The games on one NHL date, in start order. */
export async function loadSlate(
	supabase: SupabaseClient,
	dateStr: string,
): Promise<Game[]> {
	const bounds = nhlDayBounds(dateStr);
	const { data: dbGames, error } = await supabase
		.from("games")
		.select(
			"id, game_date, status, home_team, away_team, home_score, away_score, play_by_play",
		)
		.gte("game_date", bounds.start)
		.lte("game_date", bounds.end)
		.order("game_date", { ascending: true });
	if (error) throw error;

	return (dbGames ?? []).map((row) => normalizeGame(row).game);
}

/** One game with its win-probability trajectory and odds; null when the id is unknown. */
export async function loadGame(
	supabase: SupabaseClient,
	gameId: number,
): Promise<LinkedGame | null> {
	// 1. Fetch the game record from 'games' table
	const { data: gameRow, error: gameError } = await supabase
		.from("games")
		.select(
			"id, game_date, status, home_team, away_team, home_score, away_score, play_by_play",
		)
		.eq("id", String(gameId))
		.maybeSingle();

	if (gameError) throw gameError;
	if (!gameRow) return null;

	// Read optional prediction_source and event_id when deployed. Naming these
	// columns explicitly would break older installations.
	const { data: predictions, error } = await supabase
		.from("predictions")
		.select("*")
		.eq("game_id", String(gameId))
		.in("prediction_stage", ["pregame", "closing", "in_game"]);
	if (error) throw error;
	const { data: lines } = await supabase
		.from("game_odds")
		.select(
			"id, captured_at, bookmaker, home_moneyline, away_moneyline, over_under, is_closing",
		)
		.eq("game_id", String(gameId));
	const { game, feed } = normalizeGame(gameRow);
	const date =
		feed.gameDate && isNhlDate(feed.gameDate)
			? feed.gameDate
			: nhlDate(gameRow.game_date);
	return {
		game,
		date,
		detail: normalizeDetail(game, feed, predictions ?? []),
		odds: selectOdds(lines ?? []),
	};
}
