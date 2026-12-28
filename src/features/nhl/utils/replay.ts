import type { Game, PlayEvent } from "@/features/nhl/types";
import type { GameView, Moment } from "@/features/nhl/utils/links";
import { playText } from "@/features/nhl/utils/play-feed";
import { eventIndex, playChange } from "@/features/nhl/utils/timeline";

/** A requested play that isn't in the feed is null in every view. Only a
 * Replay opened without one starts somewhere of its own choosing. */
export function momentIndex(
	plays: PlayEvent[],
	id: Moment | null,
	view: GameView,
) {
	if (id !== null) return eventIndex(plays, id);
	if (view !== "replay" || !plays.length) return null;
	return Math.max(
		0,
		plays.findIndex((play) => play.event_type === "GOAL"),
	);
}

export function biggestSwings(plays: PlayEvent[]) {
	return plays
		.flatMap((play, index) => {
			const change = playChange(play, plays[index - 1]);
			return change?.delta ? [{ index, delta: change.delta }] : [];
		})
		.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
		.slice(0, 5);
}

export function replayTitle(game: Game, play: PlayEvent) {
	if (play.event_type !== "GOAL") return playText(play);
	const name =
		play.scorerLastName ||
		play.scorerName ||
		(play.scorerId ? `Player #${play.scorerId}` : null);
	const side = play.owner;
	if (!name) return side ? `Goal for ${game[side].name}` : "Goal";
	if (!side) return `${name} scores`;
	if (play.period_type === "SO") return `${name} scores in the shootout`;
	const nameOfTeam = game[side].name;
	const team = nameOfTeam.startsWith("New York ")
		? nameOfTeam
		: nameOfTeam.replace(
				/ (Red Wings|Maple Leafs|Golden Knights|Blue Jackets|Hockey Club|\S+)$/,
				"",
			);
	const score = side === "away" ? play.away_score : play.home_score;
	const margin = score - (side === "away" ? play.home_score : play.away_score);
	if (play.period_type === "OT" && margin > 0)
		return `${name} wins it for ${team} in overtime`;
	if (margin === 0) return `${name} ties it for ${team}`;
	if (margin === 1)
		return score === 1
			? `${name} opens the scoring for ${team}`
			: `${name} puts ${team} ahead`;
	if (margin > 1) return `${name} extends ${team}’s lead`;
	return score === 1
		? `${name} puts ${team} on the board`
		: `${name} cuts the deficit to ${-margin}`;
}

// NHL situation codes give away goalie, away skaters, home skaters, home goalie.
export function situation(play: PlayEvent) {
	const code = play.situationCode;
	if (
		!play.owner ||
		play.period_type === "SO" ||
		!code ||
		!/^[01][3-6][3-6][01]$/.test(code)
	)
		return null;
	const [goalie, skaters, opponents, otherGoalie] =
		play.owner === "away" ? [...code] : [...code].reverse();
	if (otherGoalie === "0") return "Empty net";
	if (goalie === "0") return "Extra attacker";
	return skaters === opponents
		? "Even strength"
		: skaters > opponents
			? "Power play"
			: "Short-handed";
}
