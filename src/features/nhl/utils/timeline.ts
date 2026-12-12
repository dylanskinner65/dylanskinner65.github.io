import type { GameDetail, PlayEvent } from "@/features/nhl/types";
import {
	isResult,
	periodLabel,
	type scoreboardState,
} from "@/features/nhl/utils/plays";

// A completed game's overview can show its pregame forecast. A selected
// deciding play is a result, with no forecast at the cursor.
export function chartForecast(
	state: ReturnType<typeof scoreboardState>,
	selected: boolean,
) {
	const result = state.final && selected;
	const prediction = result ? null : state.prediction;
	const pregame = !result && state.pregame;
	return {
		away: prediction && formatChance(prediction.away_win_probability),
		home: prediction && formatChance(prediction.home_win_probability),
		pregame,
		label: result
			? "Final"
			: pregame
				? prediction
					? "Pregame"
					: "Pregame estimate unavailable"
				: state.label,
	};
}

function formatChance(value: number) {
	const percent = (value * 100).toFixed(1);
	if (value > 0 && percent === "0.0") return "<0.1%";
	if (value < 1 && percent === "100.0") return ">99.9%";
	return `${percent}%`;
}

export function eventIndex(plays: PlayEvent[], id: number | null) {
	if (id == null) return null;
	const index = plays.findIndex((play) => play.eventId === id);
	return index < 0 ? null : index;
}

/** Percentage coordinates. Regulation and playoff periods each span 20 minutes.
 * Give the short OT and untimed shootout half a column each on small screens. */
export function timeline(detail: GameDetail, through: number | null = null) {
	const plays =
		through === null
			? detail.trajectory
			: detail.trajectory.slice(0, through + 1);
	const shootout = plays.some((p) => p.period_type === "SO");
	const shortOT = shootout || plays.some((p) => p.periodSeconds === 300);
	const count = plays.reduce((max, p) => Math.max(max, p.period), 3);
	const units = shortOT ? 3 + (count - 3) / 2 : count;
	const periods = Array.from({ length: count }, (_, i) => {
		const period = i + 1;
		const scale = i >= 3 && shortOT ? 0.5 : 1;
		return {
			label: periodLabel({
				period,
				period_type:
					shootout && period === count ? "SO" : i >= 3 ? "OT" : "REG",
			}),
			start: ((i <= 3 ? i : 3 + (i - 3) * scale) * 100) / units,
			width: (scale * 100) / units,
		};
	});
	const firstAttempt = plays.findIndex((p) => p.period_type === "SO");
	const points = plays.map((play, index) => {
		const column = periods[play.period - 1];
		const fraction =
			play.period_type === "SO"
				? (index - firstAttempt + 1) / (plays.length - firstAttempt)
				: (play.seconds_elapsed - (play.period - 1) * 1200) /
					play.periodSeconds;
		const x = column.start + column.width * Math.min(1, Math.max(0, fraction));
		const result = isResult(play);
		const winningGoal = result && play.event_type === "GOAL";
		const probability = result ? null : play.prediction?.away_win_probability;
		return {
			play,
			index,
			x,
			// A deciding goal marks the winner's end of the scale, never a forecast.
			winningGoal,
			y: winningGoal
				? play.away_score > play.home_score
					? 0
					: 100
				: probability == null
					? null
					: 100 * (1 - probability),
		};
	});
	const goals = points.filter(({ play }) => play.event_type === "GOAL");
	return { periods, points, goals };
}

type Point = ReturnType<typeof timeline>["points"][number];

// Extend a step only to the last observed play. Never backfill a missing
// opening, draw a diagonal between observations, or plot a known result.
export function forecastPath(points: Point[], pregame: GameDetail["pregame"]) {
	let path = pregame ? `M0 ${100 * (1 - pregame.away_win_probability)}` : "";
	let start = 0;
	let end = 0;
	for (const { x, y, play } of points) {
		end = x;
		if (isResult(play) || y == null || play.probabilityState !== "snapshot")
			continue;
		if (!path) {
			start = x;
			path = `M${x} ${y}`;
		} else {
			path += ` H${x} V${y}`;
		}
	}
	if (!path) return null;
	path += ` H${end}`;
	return { path, area: `${path} V50 H${start} Z` };
}

// Missing estimates sit on a separate row below the probability scale.
export const goalOffset = 14;

// A goal has a 44px target, even if it has no forecast. Elsewhere resolve
// ties to the last event on the clock. Keyboard steps retain every event.
export function nearestPlay(
	points: Point[],
	x: number,
	y: number,
	width: number,
	height: number,
) {
	let nearest = 0,
		distance = Infinity;
	let goal: number | null = null,
		goalDistance = Infinity;
	for (const point of points) {
		const dx = Math.abs((point.x * width) / 100 - x);
		if (dx <= distance) {
			distance = dx;
			nearest = point.index;
		}
		if (point.play.event_type !== "GOAL") continue;
		const dy = Math.abs(
			(point.y == null ? height + goalOffset : (point.y * height) / 100) - y,
		);
		if (dx <= 22 && dy <= 22 && dx * dx + dy * dy < goalDistance) {
			goal = point.index;
			goalDistance = dx * dx + dy * dy;
		}
	}
	return goal ?? nearest;
}

function observation(play: PlayEvent) {
	const { prediction } = play;
	if (
		play.probabilityState !== "snapshot" ||
		play.alignment !== "event_id" ||
		prediction?.event_id !== play.eventId ||
		prediction.prediction_source !== "live" ||
		prediction.prediction_stage !== "in_game" ||
		!prediction.model_version?.trim() ||
		/reconstruct/i.test(prediction.model_version) ||
		!Number.isSafeInteger(prediction.event_count) ||
		prediction.event_count < 1 ||
		isResult(play)
	)
		return null;
	return prediction;
}

/** A feed revision can remove a play between two otherwise aligned IDs.
 * Require adjacent observations both here and in the tracker's feed. */
export function playChange(play: PlayEvent, previous?: PlayEvent) {
	if (!previous || play.snapshotSpan !== 1) return null;
	const before = observation(previous);
	const after = observation(play);
	if (
		!before ||
		!after ||
		after.event_count !== before.event_count + 1 ||
		after.model_version !== before.model_version
	)
		return null;
	const from = before.away_win_probability * 100;
	const to = after.away_win_probability * 100;
	return { from, to, delta: Number((to - from).toFixed(1)) };
}
