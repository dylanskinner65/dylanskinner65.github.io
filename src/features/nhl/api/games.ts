import type { SupabaseClient } from "@supabase/supabase-js";
import type {
	Game,
	GameDetail,
	GameOdds,
	NhlEventType,
	PlayEvent,
} from "@/features/nhl/types";
import {
	isNhlDate,
	nhlDate,
	nhlDayBounds,
	shiftNhlDate,
} from "@/features/nhl/utils/links";
import {
	formatPlayDescription,
	parseTimeInPeriod,
} from "@/features/nhl/utils/plays";
import { getTeamAbbreviation } from "@/features/nhl/utils/teams";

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

	const apiGames: Game[] = (dbGames || []).map((g) => {
		const pbp = g.play_by_play
			? typeof g.play_by_play === "string"
				? JSON.parse(g.play_by_play)
				: g.play_by_play
			: {};

		const period = pbp?.periodDescriptor?.number || 1;
		const periodType = pbp?.periodDescriptor?.periodType || "REG";

		const homeAbbrev =
			pbp?.homeTeam?.abbrev || getTeamAbbreviation(g.home_team);
		const awayAbbrev =
			pbp?.awayTeam?.abbrev || getTeamAbbreviation(g.away_team);

		const homeLogo =
			pbp?.homeTeam?.logo ||
			`https://assets.nhle.com/logos/nhl/svg/${homeAbbrev}_dark.svg`;
		const awayLogo =
			pbp?.awayTeam?.logo ||
			`https://assets.nhle.com/logos/nhl/svg/${awayAbbrev}_dark.svg`;

		return {
			game_id: Number(g.id),
			start_time: g.game_date,
			status: g.status,
			period: period,
			period_type: periodType,
			home: {
				id: pbp?.homeTeam?.id || 0,
				name: g.home_team,
				abbrev: homeAbbrev,
				logo: homeLogo,
				score: g.home_score || 0,
			},
			away: {
				id: pbp?.awayTeam?.id || 0,
				name: g.away_team,
				abbrev: awayAbbrev,
				logo: awayLogo,
				score: g.away_score || 0,
			},
		};
	});

	return apiGames;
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

	// 2. Fetch both pregame and in-game predictions from 'predictions' table
	const { data: dbPredictions, error: predError } = await supabase
		.from("predictions")
		.select(
			"event_count, home_win_probability, away_win_probability, prediction_stage",
		)
		.eq("game_id", String(gameId))
		.in("prediction_stage", ["pregame", "in_game"])
		.order("event_count", { ascending: true });

	if (predError) throw predError;

	// Extract all pregame rows and grab the LATEST one to align with the active predictions run
	const pregameRows =
		dbPredictions?.filter((p) => p.prediction_stage === "pregame") || [];
	const pregameRow =
		pregameRows.length > 0 ? pregameRows[pregameRows.length - 1] : null;
	const homePregameProb = pregameRow ? pregameRow.home_win_probability : 0.5;
	const awayPregameProb = pregameRow ? pregameRow.away_win_probability : 0.5;

	// 3. Fetch odds from 'game_odds' table (favor closing odds, fallback to opening/pregame odds)
	const { data: dbOdds, error: oddsError } = await supabase
		.from("game_odds")
		.select("bookmaker, home_moneyline, away_moneyline, over_under, is_closing")
		.eq("game_id", String(gameId))
		.order("is_closing", { ascending: false });

	const odds: GameOdds | null =
		!oddsError && dbOdds && dbOdds.length > 0 ? dbOdds[0] : null;

	const pbp = gameRow.play_by_play
		? typeof gameRow.play_by_play === "string"
			? JSON.parse(gameRow.play_by_play)
			: gameRow.play_by_play
		: {};

	const game: Game = {
		game_id: gameId,
		start_time: gameRow.game_date,
		status: gameRow.status,
		period: pbp.periodDescriptor?.number || 1,
		period_type: pbp.periodDescriptor?.periodType || "REG",
		home: {
			id: pbp.homeTeam?.id || 0,
			name: gameRow.home_team,
			abbrev: pbp.homeTeam?.abbrev || getTeamAbbreviation(gameRow.home_team),
			logo:
				pbp.homeTeam?.logo ||
				`https://assets.nhle.com/logos/nhl/svg/${getTeamAbbreviation(gameRow.home_team)}_dark.svg`,
			score: gameRow.home_score || 0,
		},
		away: {
			id: pbp.awayTeam?.id || 0,
			name: gameRow.away_team,
			abbrev: pbp.awayTeam?.abbrev || getTeamAbbreviation(gameRow.away_team),
			logo:
				pbp.awayTeam?.logo ||
				`https://assets.nhle.com/logos/nhl/svg/${getTeamAbbreviation(gameRow.away_team)}_dark.svg`,
			score: gameRow.away_score || 0,
		},
	};
	const date: string = isNhlDate(pbp.gameDate || "")
		? pbp.gameDate
		: nhlDate(gameRow.game_date);
	const plays = pbp.plays || [];
	const homeTeamId = pbp.homeTeam?.id;

	const homeAbbrev =
		pbp?.homeTeam?.abbrev || getTeamAbbreviation(gameRow.home_team);
	const awayAbbrev =
		pbp?.awayTeam?.abbrev || getTeamAbbreviation(gameRow.away_team);
	const homeLogo =
		pbp?.homeTeam?.logo ||
		`https://assets.nhle.com/logos/nhl/svg/${homeAbbrev}_dark.svg`;
	const awayLogo =
		pbp?.awayTeam?.logo ||
		`https://assets.nhle.com/logos/nhl/svg/${awayAbbrev}_dark.svg`;

	// Build a fast O(1) player lookup mapping from rosterSpots
	const playerMap: Record<number, string> = {};
	if (pbp.rosterSpots) {
		pbp.rosterSpots.forEach((spot: any) => {
			const first = spot.firstName?.default || "";
			const last = spot.lastName?.default || "";
			playerMap[spot.playerId] = `${first} ${last}`.trim();
		});
	}

	let runningHomeScore = 0;
	let runningAwayScore = 0;

	// Find the first available in-game prediction
	const inGamePredictions =
		dbPredictions?.filter((p) => p.prediction_stage === "in_game") || [];

	// Start the timeline win probability at the pregame win probability
	const initialHomeProb =
		inGamePredictions.length > 0
			? inGamePredictions[0].home_win_probability
			: homePregameProb;

	let lastHomeWinProb = initialHomeProb;

	// Map to PlayEvent[]
	const trajectory: PlayEvent[] = plays.map((play: any, idx: number) => {
		const eventIndex = idx + 1;
		// Filter specifically for in-game predictions matching this event index
		const probRow = dbPredictions?.find(
			(p) => p.prediction_stage === "in_game" && p.event_count === eventIndex,
		);
		// Carry forward the last calculated probability if this specific play event index doesn't have an explicit entry
		const homeWinProb = probRow
			? probRow.home_win_probability
			: lastHomeWinProb;
		lastHomeWinProb = homeWinProb;

		const period = play.periodDescriptor?.number || 1;
		const timeStr = play.timeInPeriod || "00:00";
		const periodSeconds = parseTimeInPeriod(timeStr);

		let secondsElapsed = 0;
		let secondsRemaining = 3600;
		if (period <= 3) {
			secondsElapsed = (period - 1) * 1200 + periodSeconds;
			secondsRemaining = Math.max(0, 3600 - secondsElapsed);
		} else {
			secondsElapsed = 3600 + periodSeconds;
			secondsRemaining = 0;
		}

		if (play.typeDescKey === "goal") {
			if (play.details?.eventOwnerTeamId === homeTeamId) {
				runningHomeScore++;
			} else {
				runningAwayScore++;
			}
		}

		return {
			eventId: play.eventId,
			seconds_elapsed: secondsElapsed,
			seconds_remaining: secondsRemaining,
			period: period,
			// Fix: Force uppercase event types so that chart nodes and stats counters match correctly
			event_type: (play.typeDescKey || "unknown").toUpperCase() as NhlEventType,
			description: formatPlayDescription(
				play,
				playerMap,
				homeTeamId,
				homeAbbrev,
				awayAbbrev,
			),
			home_score: runningHomeScore,
			away_score: runningAwayScore,
			home_win_prob: homeWinProb,
		};
	});

	const detail: GameDetail = {
		game_id: gameId,
		home_team: {
			name: gameRow.home_team,
			logo: homeLogo,
			score: gameRow.home_score || 0,
			rolling_win_pct: homePregameProb,
		},
		away_team: {
			name: gameRow.away_team,
			logo: awayLogo,
			score: gameRow.away_score || 0,
			rolling_win_pct: awayPregameProb,
		},
		trajectory: trajectory,
	};

	return { game, date, detail, odds };
}
