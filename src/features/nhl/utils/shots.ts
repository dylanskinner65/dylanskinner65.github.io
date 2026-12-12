import type { Game, PlayEvent } from "@/features/nhl/types";

export type Outcome = "Goal" | "Saved" | "Missed" | "Blocked";
export type ShotSide = "home" | "away";

export interface Shot {
	index: number;
	play: PlayEvent;
	side: ShotSide | null;
	outcome: Outcome;
	point: { x: number; y: number } | null;
	distance: number | null;
}

function outcomeOf(play: PlayEvent): Outcome | null {
	if (play.period_type === "SO") return null;
	switch (play.event_type) {
		case "GOAL":
			return "Goal";
		case "SHOT-ON-GOAL":
			return "Saved";
		case "MISSED-SHOT":
			return "Missed";
		case "BLOCKED-SHOT":
			return "Blocked";
		default:
			return null;
	}
}

/** Coordinates in feet, with SVG's positive y pointing down. Rotate the whole
 * rink between ends, never fold shots into the attacking zone. */
function rinkPoint(play: PlayEvent) {
	const { xCoord: x, yCoord: y, homeTeamDefendingSide: end } = play;
	if (
		x == null ||
		y == null ||
		!Number.isFinite(x) ||
		!Number.isFinite(y) ||
		(end !== "left" && end !== "right")
	)
		return null;
	// Distance from the inner rectangle to the boards, including rounded corners.
	if (
		Math.hypot(Math.max(0, Math.abs(x) - 72), Math.max(0, Math.abs(y) - 14.5)) >
		28
	)
		return null;
	const sign = end === "left" ? 1 : -1;
	return { x: sign * x, y: -sign * y };
}

export function shotForPlay(
	game: Game,
	play: PlayEvent,
	index: number,
): Shot | null {
	const outcome = outcomeOf(play);
	if (!outcome) return null;
	const team = play.shootingTeamId;
	const side = !team
		? null
		: team === game.home.id
			? "home"
			: team === game.away.id
				? "away"
				: null;
	const point = side ? rinkPoint(play) : null;
	const goalX = side === "home" ? 89 : -89;
	// The feed locates a block where the puck was stopped.
	const distance =
		point && outcome !== "Blocked"
			? Math.round(Math.hypot(point.x - goalX, point.y))
			: null;
	return { index, play, side, outcome, point, distance };
}

export function shotsThrough(
	game: Game,
	trajectory: PlayEvent[],
	activeIndex: number | null,
) {
	const shots: Shot[] = [];
	for (
		let index = 0;
		index < trajectory.length && (activeIndex === null || index <= activeIndex);
		index++
	) {
		const shot = shotForPlay(game, trajectory[index], index);
		if (shot) shots.push(shot);
	}
	return shots;
}

// Only run on an explicit step forward. The rendered map and picker never
// need the rest of the feed, or even whether another matching shot exists.
export function nextMatchingShot(
	game: Game,
	plays: PlayEvent[],
	from: number,
	accept: (shot: Shot) => boolean,
) {
	for (let i = from + 1; i < plays.length; i++) {
		const shot = shotForPlay(game, plays[i], i);
		if (shot && accept(shot)) return i;
	}
}

/** Points are in paint order. Prefer the top mark for an exact tie. */
export function nearestShot(
	shots: Shot[],
	x: number,
	y: number,
	radius: number,
) {
	let closest: Shot | undefined;
	for (const shot of shots) {
		if (!shot.point) continue;
		const distance = Math.hypot(shot.point.x - x, shot.point.y - y);
		if (distance <= radius) {
			closest = shot;
			radius = distance;
		}
	}
	return closest;
}
