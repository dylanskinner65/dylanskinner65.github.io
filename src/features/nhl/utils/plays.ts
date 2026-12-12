import type {
	CoordinatePoint,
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
export const parseTimeInPeriod = (timeStr: string): number => {
	if (!/^\d{1,2}:[0-5]\d$/.test(timeStr)) return 0;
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
export function playClock(play: PlayEvent) {
	return play.period_type === "SO" || !play.timeInPeriod
		? periodLabel(play)
		: `${periodLabel(play)} · ${play.timeInPeriod}`;
}
export function probabilityLabel(play: PlayEvent) {
	if (!play.prediction) return "Unavailable";
	const label =
		play.alignment === "pregame"
			? "Pregame"
			: play.probabilityState === "carried"
				? "Carried forward"
				: play.alignment === "event_id"
					? "Snapshot"
					: "Approximate";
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
	const latest = index == null || index === detail.trajectory.length - 1;
	if (
		event?.event_type === "GAME-END" ||
		(latest && /^(final|off)$/i.test(game.status))
	) {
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

/**
 * Map coordinates for win probability SVG trajectory chart
 */
export const getCoordinates = (traj: PlayEvent[]): CoordinatePoint[] => {
	if (!traj || traj.length === 0) return [];

	const svgWidth = 800;
	const svgHeight = 250;
	const maxTime = 3600; // 60 minutes

	return traj.flatMap((pt, i) => {
		if (pt.home_win_prob === null) return [];
		// Map X based on elapsed time (up to 3600s or maximum elapsed in OT)
		const seconds = pt.seconds_elapsed;
		const tMax = Math.max(maxTime, traj[traj.length - 1].seconds_elapsed);
		const x = (seconds / tMax) * (svgWidth - 40) + 20; // 20px padding left/right

		// Map Y based on win probability (0 is at top, so subtract from height)
		const y = svgHeight - (pt.home_win_prob * (svgHeight - 40) + 20);

		return [{ x, y, pt, idx: i, probability: pt.home_win_prob }];
	});
};
