import type { Game, PlayEvent } from "@/features/nhl/types";
import { periodLabel } from "@/features/nhl/utils/plays";

import { playChange } from "@/features/nhl/utils/timeline";

export function playGroups(trajectory: PlayEvent[], scoringOnly: boolean) {
	const periods = new Map<number, number[]>();
	trajectory.forEach((play, index) => {
		if (scoringOnly && play.event_type !== "GOAL") return;
		// Goals form one short list. Keep the original indexes for the chart,
		// cumulative stats and the observation immediately before each goal.
		const group = scoringOnly ? 0 : play.period;
		const indexes = periods.get(group);
		if (indexes) indexes.push(index);
		else periods.set(group, [index]);
	});
	return [...periods].sort(([a], [b]) => a - b);
}

export function awayChange(play: PlayEvent, previous?: PlayEvent) {
	const change = playChange(play, previous);
	if (!change) return null;
	return (change.delta > 0 ? "+" : "") + change.delta.toFixed(1);
}

export function playTeam(play: PlayEvent, game: Game) {
	// A blocked shot can be recorded against either player. The description
	// leads with the shooter, so its team label should follow the shooter too.
	if (play.event_type === "BLOCKED-SHOT" && play.shootingTeamId) {
		if (play.shootingTeamId === game.away.id) return "away";
		if (play.shootingTeamId === game.home.id) return "home";
	}
	return play.owner;
}

export function playText(play: PlayEvent) {
	// Some participants (goalies, faceoff opponents, etc.) are available
	// only in the normalized description. Preserve names and unknown events.
	const text = play.description.replace(/^(?:\[[^\]]+\]\s*)+/, "");
	switch (play.event_type) {
		case "GOAL": {
			const scorer =
				play.scorerName || (play.scorerId ? `Player #${play.scorerId}` : "");
			const assists = play.assists.map(
				({ name, id }) => name || `Player #${id}`,
			);
			const goal = scorer ? `${scorer} scores` : "Goal";
			return assists.length
				? `${goal}, assisted by ${assists.join(" and ")}`
				: goal;
		}
		case "FACEOFF":
			return text.replace(
				/^Faceoff Won: (.+) \(vs (.+)\)$/,
				"$1 wins the faceoff against $2",
			);
		case "HIT":
			return text.replace(/^Hit: (.+) on (.+)$/, "$1 hits $2");
		case "SHOT-ON-GOAL":
			return text
				.replace(
					/^Shot on Goal: ([^(]+?) \(Saved by (.+)\)$/,
					"$1’s shot is saved by $2",
				)
				.replace(/^Shot on Goal: (.+)$/, "$1 shoots on goal");
		case "BLOCKED-SHOT":
			return text.replace(
				/^Shot Blocked: by (.+) \(Shot by (.+)\)$/,
				"$2’s shot is blocked by $1",
			);
		case "MISSED-SHOT":
			return text.replace(/^Missed Shot: (.+)$/, "$1 misses the net");
		case "PENALTY":
			return text.replace(
				/^Penalty: (.+) on (.+?)(?: \(drawn by (.+)\))?$/,
				(_, call, player, drawn) => {
					const subject =
						player === "Player" ? "Penalty" : `${player} takes a penalty`;
					return `${subject} (${call.toLowerCase()})${drawn ? `, drawn by ${drawn}` : ""}`;
				},
			);
		case "TAKEAWAY":
			return text.replace(/^Takeaway: (.+)$/, "$1 takes the puck away");
		case "GIVEAWAY":
			return text.replace(/^Giveaway: (.+)$/, "$1 gives the puck away");
		case "STOPPAGE":
			return text === "Stoppage: Goalie Stopped After Sog"
				? "Goalie covers the puck"
				: text.replace(
						/^Stoppage: (.+)$/,
						(_, reason) => `Play stops (${reason.toLowerCase()})`,
					);
		case "PERIOD-START":
		case "PERIOD-END": {
			const period =
				play.period <= 3 ? `period ${play.period}` : periodLabel(play);
			return `${play.event_type === "PERIOD-START" ? "Start" : "End"} of ${period}`;
		}
		case "GAME-END":
			return "End of game";
		default:
			return text === "Delayed Penalty"
				? "Delayed penalty"
				: text || "Play details unavailable";
	}
}
