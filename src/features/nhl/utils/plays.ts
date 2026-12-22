import type {
	DualTeamStats,
	Game,
	GameDetail,
	PlayEvent,
} from "@/features/nhl/types";
import type { FeedPlay } from "@/features/nhl/utils/normalize";

/**
 * Format decimal moneyline odds to American format (+150, -110)
 */
export const formatAmericanOdds = (decimal: number | undefined): string => {
	if (!decimal || !Number.isFinite(decimal) || decimal <= 1) return "";
	if (decimal >= 2.0) {
		const val = Math.round((decimal - 1) * 100);
		return `+${val}`;
	}
	const val = Math.round(100 / (decimal - 1));
	return `-${val}`;
};

/**
 * Parse a standard NHL time string ("MM:SS") into elapsed seconds in the period
 */
export const parseTimeInPeriod = (timeStr: string): number | null => {
	if (!/^\d{1,2}:[0-5]\d$/.test(timeStr)) return null;
	const parts = timeStr.split(":");
	return Number.parseInt(parts[0], 10) * 60 + Number.parseInt(parts[1], 10);
};

/**
 * Custom play formatter to build granular, human-readable descriptors
 */
export const formatPlayDescription = (
	play: FeedPlay,
	playerMap: Record<number, string>,
	teamAbbrev: string,
): string => {
	const type = play.typeDescKey || "";
	const details = play.details || {};
	const teamPrefix = teamAbbrev ? `[${teamAbbrev}] ` : "";

	const getPlayerName = (id: number | undefined): string => {
		if (!id) return "";
		return playerMap[id] || `Player #${id}`;
	};

	const cleanTypeName = (t: string): string => {
		return t
			.split("-")
			.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
			.join(" ");
	};

	switch (type) {
		case "goal": {
			const scorer = getPlayerName(details.scoringPlayerId);
			const assist1 = getPlayerName(details.assist1PlayerId);
			const assist2 = getPlayerName(details.assist2PlayerId);
			let desc = `${teamPrefix}GOAL: ${scorer}`;
			const assists = [assist1, assist2].filter(Boolean);
			if (assists.length > 0) {
				desc += ` (Assists: ${assists.join(", ")})`;
			} else {
				desc += " (Unassisted)";
			}
			return desc;
		}
		case "hit": {
			const hitter = getPlayerName(details.hittingPlayerId) || "Player";
			const hittee = getPlayerName(details.hitteePlayerId) || "Player";
			return `${teamPrefix}Hit: ${hitter} on ${hittee}`;
		}
		case "shot-on-goal": {
			const shooter = getPlayerName(details.shootingPlayerId) || "Player";
			const goalie = getPlayerName(details.goalieInNetId);
			let desc = `${teamPrefix}Shot on Goal: ${shooter}`;
			if (goalie) desc += ` (Saved by ${goalie})`;
			return desc;
		}
		case "missed-shot": {
			const shooter = getPlayerName(details.shootingPlayerId) || "Player";
			return `${teamPrefix}Missed Shot: ${shooter}`;
		}
		case "blocked-shot": {
			const blocker = getPlayerName(details.blockingPlayerId) || "Player";
			const shooter = getPlayerName(details.shootingPlayerId) || "Player";
			return `${teamPrefix}Shot Blocked: by ${blocker} (Shot by ${shooter})`;
		}
		case "penalty": {
			const committed = getPlayerName(details.committedByPlayerId) || "Player";
			const drawn = getPlayerName(details.drawnByPlayerId);
			const pType = details.descKey
				? cleanTypeName(details.descKey)
				: "Penalty";
			const mins = details.duration ? `${details.duration} min ` : "";
			let desc = `${teamPrefix}Penalty: ${mins}${pType} on ${committed}`;
			if (drawn) desc += ` (drawn by ${drawn})`;
			return desc;
		}
		case "faceoff": {
			const winner = getPlayerName(details.winningPlayerId) || "Player";
			const loser = getPlayerName(details.losingPlayerId) || "Player";
			return `${teamPrefix}Faceoff Won: ${winner} (vs ${loser})`;
		}
		case "stoppage": {
			const reason = details.reason
				? cleanTypeName(details.reason)
				: "Stoppage";
			return `Stoppage: ${reason}`;
		}
		case "takeaway": {
			const player = getPlayerName(details.playerId) || "Player";
			return `${teamPrefix}Takeaway: ${player}`;
		}
		case "giveaway": {
			const player = getPlayerName(details.playerId) || "Player";
			return `${teamPrefix}Giveaway: ${player}`;
		}
		case "period-start":
		case "period-end": {
			const period = play.periodDescriptor?.number ?? 1;
			const label =
				period <= 3
					? `Period ${period}`
					: periodLabel({
							period,
							period_type: play.periodDescriptor?.periodType ?? "OT",
						});
			return `${label} ${type === "period-start" ? "Start" : "End"}`;
		}
		case "game-end":
			return "Game End";
		default:
			return teamPrefix
				? `${teamPrefix}${cleanTypeName(type)}`
				: cleanTypeName(type);
	}
};

/**
 * Dynamic live team stats aggregation up to the active index
 */
export const getAggregatedStats = (
	gameDetail: GameDetail | null,
	selectedGame: Game | undefined,
	activeIndex: number | null,
): DualTeamStats => {
	const stats: DualTeamStats = {
		home: {
			goals: 0,
			shots: 0,
			blocked: 0,
			takeaways: 0,
			giveaways: 0,
			faceoffs: 0,
			penalties: 0,
			hits: 0,
			missed: 0,
		},
		away: {
			goals: 0,
			shots: 0,
			blocked: 0,
			takeaways: 0,
			giveaways: 0,
			faceoffs: 0,
			penalties: 0,
			hits: 0,
			missed: 0,
		},
	};

	if (!gameDetail || !selectedGame) return stats;

	// Aggregate up to active scrubber index, or total game if inactive
	const limitIdx =
		activeIndex !== null ? activeIndex : gameDetail.trajectory.length - 1;

	for (let i = 0; i <= limitIdx; i++) {
		const event = gameDetail.trajectory[i];
		if (!event?.owner || event.period_type === "SO") continue;
		const target = stats[event.owner];

		const type = event.event_type;
		if (type === "GOAL") {
			target.goals++;
			target.shots++;
		} else if (type === "SHOT-ON-GOAL") {
			target.shots++;
		} else if (type === "BLOCKED-SHOT") {
			const blocker = event.blockingTeamId;
			if (!blocker || !event.shootingTeamId || blocker === event.shootingTeamId)
				continue;
			if (blocker === selectedGame.home.id) stats.home.blocked++;
			if (blocker === selectedGame.away.id) stats.away.blocked++;
		} else if (type === "TAKEAWAY") {
			target.takeaways++;
		} else if (type === "GIVEAWAY") {
			target.giveaways++;
		} else if (type === "FACEOFF") {
			target.faceoffs++;
		} else if (type === "PENALTY") {
			target.penalties++;
		} else if (type === "HIT") {
			target.hits++;
		} else if (type === "MISSED-SHOT") {
			target.missed++;
		}
	}

	return stats;
};

export function periodLabel({
	period,
	period_type,
}: Pick<Game, "period" | "period_type">) {
	return period_type === "SO"
		? "SO"
		: period <= 3
			? `P${period}`
			: period === 4
				? "OT"
				: `${period - 3}OT`;
}
export function playClock(play: PlayEvent, withUnits = false) {
	return play.period_type === "SO" || !play.timeRemaining
		? periodLabel(play)
		: `${periodLabel(play)} · ${play.timeRemaining}${withUnits ? " left" : ""}`;
}
export function probabilityLabel(play: PlayEvent, compact = false) {
	if (!play.prediction) return "Unavailable";
	if (play.alignment === "pregame") return "Pregame";
	const approximate = play.alignment === "event_count";
	if (play.probabilityState === "carried")
		return approximate && !compact
			? "Carried forward · Approximate"
			: "Carried forward";
	if (compact && approximate) return "Approximate";
	const label = approximate ? "Update · Approximate" : "Update";
	return play.snapshotSpan && play.snapshotSpan > 1
		? `${label} · ${play.snapshotSpan} plays`
		: label;
}

export function getGameStatusText(
	detail: GameDetail | null,
	game: Game | undefined,
	index: number | null,
	live: boolean,
) {
	if (!game || !detail) return "VS";
	const event = detail.trajectory[index ?? detail.trajectory.length - 1];
	const latest = index == null;
	if ((event && isResult(event)) || (latest && isFinal(game))) {
		const end = game.period >= 4 ? game : (event ?? game);
		return end.period <= 3 ? "FINAL" : `FINAL / ${periodLabel(end)}`;
	}
	if (!event && !live) return "VS";
	const label = periodLabel(event ?? game);
	if (event?.event_type === "PERIOD-END") {
		if (event.period === 3) return "End of Regulation";
		if (event.period <= 2 && latest && live)
			return event.period === 1 ? "1st Intermission" : "2nd Intermission";
		return `End of ${label}`;
	}
	return latest && live ? `LIVE / ${label}` : label;
}

/** A completed game may have a result row, or end at the last horn. */
export function isResult(play: PlayEvent) {
	return (
		play.event_type === "GAME-END" ||
		(play.period_type === "SO" && play.away_score !== play.home_score) ||
		(play.event_type === "GOAL" && play.period_type === "OT") ||
		(play.event_type === "PERIOD-END" &&
			play.period >= 3 &&
			play.away_score !== play.home_score)
	);
}

export function isFinal(game: Game) {
	return /^(final|off)$/i.test(game.status);
}

export function isPregame(game: Pick<Game, "status">) {
	return /^(pre|fut|future|scheduled|pregame|pre-game|upcoming)$/i.test(
		game.status,
	);
}

export function startTime(game: Game) {
	return new Date(game.start_time).toLocaleTimeString("en-US", {
		hour: "numeric",
		minute: "2-digit",
		timeZone: "America/New_York",
		timeZoneName: "short",
	});
}

// A result is known, so the only forecast shown beside it is the pregame one.
// Keep a selected event independent of the current score and live clock.
export function scoreboardState(
	game: Game,
	detail: GameDetail,
	index: number | null,
	live: boolean,
) {
	const selected = index === null ? undefined : detail.trajectory[index];
	const play = selected ?? detail.trajectory.at(-1);
	const final = Boolean(play && isResult(play)) || (!selected && isFinal(game));
	const prediction = final || !play ? detail.pregame : play.prediction;
	let clock: string;

	if (final) {
		clock = getGameStatusText(detail, game, index, live).replace(
			"FINAL",
			"Final",
		);
	} else if (selected) {
		clock = playClock(selected);
	} else if (!live) {
		clock = play ? playClock(play) : game.status;
	} else if (game.clock?.inIntermission) {
		clock = "Intermission";
	} else if (play?.event_type === "PERIOD-END") {
		clock = getGameStatusText(detail, game, index, live);
	} else if (game.period_type !== "SO" && game.clock?.timeRemaining) {
		clock = `${periodLabel(game)} · ${game.clock.timeRemaining}`;
	} else {
		clock = play ? playClock(play) : periodLabel(game);
	}
	return {
		final,
		away: selected?.away_score ?? game.away.score,
		home: selected?.home_score ?? game.home.score,
		prediction,
		pregame: final || !play || play.alignment === "pregame",
		label: play && !final ? probabilityLabel(play) : null,
		clock,
		remaining: clock.includes("·"),
		live: live && !selected && !final,
		upcoming: !play && isPregame(game),
	};
}
