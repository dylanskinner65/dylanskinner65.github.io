import type {
	Game,
	GameDetail,
	NhlEventType,
	PlayEvent,
	Prediction,
} from "@/features/nhl/types";
import { teamLogoUrl } from "@/features/nhl/utils/logos";
import { scheduleException } from "@/features/nhl/utils/matchup";
import {
	formatPlayDescription,
	isPregame,
	parseTimeInPeriod,
} from "@/features/nhl/utils/plays";
import { indexPredictions } from "@/features/nhl/utils/predictions";
import { getTeamAbbreviation } from "@/features/nhl/utils/teams";

interface Period {
	number: number;
	periodType: string;
}
interface FeedTeam {
	id?: number;
	abbrev?: string;
	logo?: string;
	darkLogo?: string;
	score?: number;
}
export interface FeedPlay {
	eventId: number;
	typeDescKey: string;
	periodDescriptor?: Period;
	timeInPeriod?: string;
	situationCode?: string;
	timeRemaining?: string;
	homeTeamDefendingSide?: "left" | "right";
	details?: {
		eventOwnerTeamId?: number;
		shootingPlayerId?: number;
		scoringPlayerId?: number;
		xCoord?: number;
		yCoord?: number;
		shotType?: string;
		homeScore?: number;
		awayScore?: number;
		assist1PlayerId?: number;
		assist2PlayerId?: number;
		hittingPlayerId?: number;
		hitteePlayerId?: number;
		goalieInNetId?: number;
		blockingPlayerId?: number;
		committedByPlayerId?: number;
		drawnByPlayerId?: number;
		descKey?: string;
		duration?: number;
		winningPlayerId?: number;
		losingPlayerId?: number;
		reason?: string;
		playerId?: number;
	};
}
interface Feed {
	gameType?: number;
	venue?: { default: string };
	clock?: Game["clock"];
	gameDate?: string;
	periodDescriptor?: Period;
	homeTeam?: FeedTeam;
	awayTeam?: FeedTeam;
	rosterSpots?: {
		playerId: number;
		teamId: number;
		sweaterNumber?: number;
		positionCode?: string;
		headshot?: string;
		firstName?: { default: string };
		lastName?: { default: string };
	}[];
	plays?: FeedPlay[];
}
interface GameRow {
	id: string;
	game_date: string;
	status: string;
	home_team: string;
	away_team: string;
	home_score: number | null;
	away_score: number | null;
	play_by_play: Feed | string | null;
	schedule_fields?: Pick<Feed, "homeTeam" | "awayTeam" | "venue"> | null;
}

function parseFeed(raw: GameRow["play_by_play"]): Feed {
	if (typeof raw !== "string") return raw ?? {};
	try {
		return JSON.parse(raw) ?? {};
	} catch {
		return {};
	}
}

export function normalizeGame(row: GameRow) {
	const raw = parseFeed(row.play_by_play);
	const schedule = row.schedule_fields;
	// The schedule travels on every snapshot, even when play_by_play is
	// unchanged. Don't write it back into the cached revision. A rescheduled
	// game can still have an empty feed carrying the old date and venue.
	const scheduled =
		!raw.plays?.length && (isPregame(row) || scheduleException(row) !== null);
	const feed = schedule
		? {
				...raw,
				gameDate: scheduled ? undefined : raw.gameDate,
				venue: scheduled
					? (schedule.venue ?? raw.venue)
					: (raw.venue ?? schedule.venue),
				homeTeam: scheduled
					? (schedule.homeTeam ?? raw.homeTeam)
					: { ...schedule.homeTeam, ...raw.homeTeam },
				awayTeam: scheduled
					? (schedule.awayTeam ?? raw.awayTeam)
					: { ...schedule.awayTeam, ...raw.awayTeam },
			}
		: raw;
	const period = feed.periodDescriptor ?? feed.plays?.at(-1)?.periodDescriptor;
	function team(name: string, score: number | null, data?: FeedTeam) {
		const abbrev = data?.abbrev || getTeamAbbreviation(name);
		return {
			name,
			abbrev,
			logo: teamLogoUrl(abbrev, "light", data),
			darkLogo: teamLogoUrl(abbrev, "dark", data),
			id: data?.id ?? 0,
			score: score ?? data?.score ?? 0,
		};
	}
	const game: Game = {
		game_id: Number(row.id),
		venue: feed.venue?.default ?? null,
		clock: feed.clock ?? null,
		start_time: row.game_date,
		status: row.status,
		period: period?.number ?? 1,
		period_type: period?.periodType ?? "REG",
		home: team(row.home_team, row.home_score, feed.homeTeam),
		away: team(row.away_team, row.away_score, feed.awayTeam),
	};
	return { game, feed };
}

export function normalizeDetail(
	game: Game,
	feed: Feed,
	rows: Prediction[],
): GameDetail {
	const names: Record<number, string> = {};
	const surnames: Record<number, string> = {};
	const teams = new Map<number, number>();
	const roster = (feed.rosterSpots ?? []).map((spot) => {
		names[spot.playerId] =
			`${spot.firstName?.default ?? ""} ${spot.lastName?.default ?? ""}`.trim();
		if (spot.lastName?.default) surnames[spot.playerId] = spot.lastName.default;
		teams.set(spot.playerId, spot.teamId);
		return {
			id: spot.playerId,
			teamId: spot.teamId,
			name: names[spot.playerId] || `Player #${spot.playerId}`,
			number: spot.sweaterNumber ?? null,
			position: spot.positionCode ?? "",
			headshot: spot.headshot?.startsWith("https://assets.nhle.com/mugs/")
				? spot.headshot
				: null,
		};
	});
	const plays = feed.plays ?? [];
	const { pregame, closing, snapshots } = indexPredictions(rows, plays);
	let prediction = pregame;
	let previousIndex = -1;
	let home = 0,
		away = 0;
	const side = (id: number | null) =>
		!id
			? null
			: id === game.home.id
				? "home"
				: id === game.away.id
					? "away"
					: null;
	// Older rows may omit gameType. The game ID and longer overtime
	// clocks distinguish playoff periods from the five-minute regular OT.
	const playoffs =
		feed.gameType === 3 ||
		String(game.game_id).slice(4, 6) === "03" ||
		plays.some(
			(p) =>
				p.periodDescriptor?.periodType === "OT" &&
				(p.periodDescriptor.number > 4 ||
					(parseTimeInPeriod(p.timeRemaining ?? "") ?? 0) > 300 ||
					(parseTimeInPeriod(p.timeInPeriod ?? "") ?? 0) > 300),
		);
	let lastElapsed = 0;
	const trajectory = plays.map((play, i): PlayEvent => {
		const d = play.details ?? {};
		const eventOwnerTeamId = d.eventOwnerTeamId ?? null;
		const owner = side(eventOwnerTeamId);
		const period = Math.max(1, play.periodDescriptor?.number ?? 1);
		const period_type =
			play.periodDescriptor?.periodType ?? (period > 3 ? "OT" : "REG");
		const shootout = period_type === "SO";
		const periodSeconds = shootout ? 0 : period > 3 && !playoffs ? 300 : 1200;
		const remaining = parseTimeInPeriod(play.timeRemaining ?? "");
		const seconds =
			remaining == null
				? parseTimeInPeriod(play.timeInPeriod ?? "")
				: periodSeconds - remaining;
		const validTime =
			!shootout && seconds != null && seconds >= 0 && seconds <= periodSeconds;
		const left = validTime ? periodSeconds - seconds : null;
		// An untimed play keeps its place in feed order without inventing a clock.
		const start = shootout ? 3900 : (period - 1) * 1200;
		const elapsed = validTime ? start + seconds : Math.max(lastElapsed, start);
		lastElapsed = elapsed;
		const event_type = (
			play.typeDescKey || "unknown"
		).toUpperCase() as NhlEventType;
		if (event_type === "GOAL" && !shootout) {
			home = d.homeScore ?? home + Number(owner === "home");
			away = d.awayScore ?? away + Number(owner === "away");
		}
		if (
			shootout &&
			(event_type === "GAME-END" ||
				(i === plays.length - 1 && /^(off|final)$/i.test(game.status)))
		) {
			home = game.home.score;
			away = game.away.score;
		}
		const scorerId = d.scoringPlayerId ?? null;
		const shooterId = d.shootingPlayerId ?? scorerId;
		const shot = [
			"GOAL",
			"SHOT-ON-GOAL",
			"MISSED-SHOT",
			"BLOCKED-SHOT",
		].includes(event_type);
		const blockerId = d.blockingPlayerId ?? null;
		const blockingTeamId = blockerId ? (teams.get(blockerId) ?? null) : null;
		const shooterTeam = shooterId ? teams.get(shooterId) : undefined;
		// In older feeds a block can belong to the blocker. Resolve the
		// shooter from the roster first. A same-team block is also possible.
		let shootingTeamId = shooterTeam ?? null;
		if (shot && !shootingTeamId && owner) {
			shootingTeamId = eventOwnerTeamId;
			if (
				event_type === "BLOCKED-SHOT" &&
				blockingTeamId === eventOwnerTeamId &&
				d.reason !== "teammate-blocked"
			) {
				shootingTeamId = game[owner === "home" ? "away" : "home"].id || null;
			}
		}
		const snapshot = snapshots.get(i);
		const snapshotSpan = snapshot ? i - previousIndex : null;
		if (snapshot) {
			prediction = snapshot;
			previousIndex = i;
		}
		return {
			eventId: play.eventId,
			event_type,
			period,
			period_type,
			timeInPeriod: play.timeInPeriod ?? null,
			timeRemaining:
				left == null
					? null
					: `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`,
			periodSeconds,
			seconds_elapsed: elapsed,
			seconds_remaining: Math.max(0, 3600 - elapsed),
			eventOwnerTeamId,
			owner,
			shootingTeamId,
			blockingTeamId,
			blockerId,
			goalieId: d.goalieInNetId ?? null,
			hitterId: d.hittingPlayerId ?? null,
			winnerId: d.winningPlayerId ?? null,
			loserId: d.losingPlayerId ?? null,
			playerId: d.playerId ?? null,
			penalty:
				event_type === "PENALTY"
					? {
							playerId: d.committedByPlayerId ?? null,
							minutes: d.duration ?? null,
							reason: d.descKey?.replaceAll("-", " ") ?? null,
						}
					: null,
			scorerId,
			scorerLastName: scorerId ? (surnames[scorerId] ?? null) : null,
			situationCode: play.situationCode ?? null,
			shooterId,
			shooterName: shooterId ? names[shooterId] || null : null,
			assists: [d.assist1PlayerId, d.assist2PlayerId].flatMap((id) =>
				id ? [{ id, name: names[id] || null }] : [],
			),
			scorerName: scorerId ? names[scorerId] || null : null,
			xCoord: d.xCoord ?? null,
			yCoord: d.yCoord ?? null,
			shotType: d.shotType ?? null,
			homeTeamDefendingSide: play.homeTeamDefendingSide ?? null,
			description: formatPlayDescription(
				play,
				names,
				owner ? game[owner].abbrev : "",
			),
			home_score: home,
			away_score: away,
			prediction,
			home_win_prob: prediction?.home_win_probability ?? null,
			probabilityState: snapshot
				? "snapshot"
				: prediction
					? "carried"
					: "missing",
			snapshotSpan,
			alignment: !prediction
				? null
				: prediction.prediction_stage === "pregame"
					? "pregame"
					: prediction.event_id != null
						? "event_id"
						: "event_count",
		};
	});
	return { game_id: game.game_id, roster, pregame, closing, trajectory };
}
