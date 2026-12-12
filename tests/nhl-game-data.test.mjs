import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import fixture from "./fixtures/nhl-2026020485.json" with { type: "json" };

// Node 22 strips TS types. Resolve the same source aliases as Vite.
const hook = registerHooks({
	resolve(specifier, context, next) {
		if (specifier.startsWith("@/features/nhl/"))
			return next(
				new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href,
				context,
			);
		return next(specifier, context);
	},
});
const { teamLogoSources } = await import("../src/features/nhl/utils/logos.ts");
const { normalizeDetail, normalizeGame } = await import(
	"../src/features/nhl/utils/normalize.ts"
);
const {
	getAggregatedStats,
	getGameStatusText,
	probabilityLabel,
	playClock,
	scoreboardState,
} = await import("../src/features/nhl/utils/plays.ts");
const { selectOdds } = await import("../src/features/nhl/utils/predictions.ts");
const {
	chartForecast,
	timeline,
	forecastPath,
	nearestPlay,
	playChange,
	eventIndex,
} = await import("../src/features/nhl/utils/timeline.ts");
const { biggestSwings, momentIndex, nextGoal, replayTitle, situation } =
	await import("../src/features/nhl/utils/replay.ts");
hook.deregister();

const { game, feed } = normalizeGame({
	id: String(fixture.id),
	status: "final",
	home_team: "Vancouver Canucks",
	away_team: "Washington Capitals",
	play_by_play: JSON.stringify(fixture),
});
const detail = (rows = [], plays = feed.plays) =>
	normalizeDetail(game, { ...feed, plays }, rows);
const row = (count, prob, extra = {}) => ({
	id: String(count),
	prediction_stage: "in_game",
	predicted_at: "2026-12-08T00:00:00Z",
	event_count: count,
	home_win_probability: prob,
	away_win_probability: 1 - prob,
	model_version: "v1",
	...extra,
});

const logos = "https://assets.nhle.com/logos/nhl/svg/";

test("pregame teams use the right logo in each theme without repeating failed URLs", () => {
	const { game } = normalizeGame({
		status: "scheduled",
		home_team: "Dallas Stars",
		away_team: "St. Louis Blues",
		play_by_play: null,
	});
	for (const team of [game.away, game.home]) {
		const base = logos + team.abbrev;
		assert.equal(team.logo, `${base}_light.svg`);
		assert.equal(team.darkLogo, `${base}_dark.svg`);
		for (const theme of ["light", "dark"]) {
			assert.deepEqual(teamLogoSources(team, theme), [`${base}_${theme}.svg`]);
		}
	}
});

test("a single NHL logo preserves alternate artwork before falling back to the team mark", () => {
	assert.equal(game.away.darkLogo, fixture.awayTeam.darkLogo);
	assert.equal(game.away.logo, `${logos}WSH_secondary_light.svg`);
	const team = { ...game.away, darkLogo: null };
	assert.deepEqual(teamLogoSources(team, "dark"), [
		fixture.awayTeam.darkLogo,
		`${logos}WSH_dark.svg`,
	]);
	assert.deepEqual(teamLogoSources({ ...team, logo: "special.svg" }, "dark"), [
		`${logos}WSH_dark.svg`,
	]);
	assert.equal(
		teamLogoSources({ ...team, darkLogo: "special.svg" }, "dark")[0],
		"special.svg",
	);
});

test("NHL 2026020485 excerpt preserves shots and counts saves plus goals, independently of descriptions", () => {
	const data = detail();
	const [save, block, , goal] = data.trajectory;
	assert.equal(game.venue, "Rogers Arena");
	assert.equal(game.clock.inIntermission, false);
	assert.equal(save.eventId, 95);
	assert.equal(save.yCoord, 0);
	assert.equal(save.shotType, "tip-in");
	assert.equal(save.shooterName, "Dylan Strome");
	assert.equal(block.eventOwnerTeamId, 15);
	assert.equal(block.shootingTeamId, 15);
	assert.equal(block.blockingTeamId, 23);
	assert.equal(goal.homeTeamDefendingSide, "left");
	assert.equal(goal.scorerId, 8484186);
	assert.equal(goal.shooterId, goal.scorerId);
	assert.equal(goal.scorerName, "Ryan Leonard");
	assert.equal(goal.assists[0].name, "Cole Hutson");
	for (const event of data.trajectory) event.description = "[VAN] corrupted";
	const stats = getAggregatedStats(data, game, null);
	assert.equal(stats.away.shots, 2);
	assert.equal(stats.home.blocked, 1);
	assert.equal(stats.away.missed, 1);
	assert.equal(getAggregatedStats(data, game, 2).away.shots, 1);
});
test("roster overrides block ownership and unknown owners do not become away goals", () => {
	const block = feed.plays[1];
	const data = detail(
		[],
		[
			{ ...block, details: { ...block.details, eventOwnerTeamId: 23 } },
			{
				...block,
				details: {
					...block.details,
					blockingPlayerId: 8478440,
					reason: "teammate-blocked",
				},
			},
			{
				eventId: 77,
				typeDescKey: "goal",
				details: { eventOwnerTeamId: 999, xCoord: 0 },
			},
		],
	);
	assert.equal(data.trajectory[0].shootingTeamId, 15);
	const unknown = data.trajectory.at(-1);
	assert.equal(unknown.xCoord, 0);
	assert.equal(unknown.owner, null);
	assert.equal(unknown.away_score, 0);
	assert.equal(unknown.shootingTeamId, null);
	const stats = getAggregatedStats(data, game, null);
	assert.equal(stats.home.blocked, 1);
	assert.equal(stats.away.blocked, 0);
	assert.equal(stats.away.goals, 0);
});
test("second overtime and shootout have distinct clocks and scoring rules", () => {
	const ot = {
		eventId: 401,
		typeDescKey: "goal",
		periodDescriptor: { number: 5, periodType: "OT" },
		timeInPeriod: "03:07",
		details: { eventOwnerTeamId: 23 },
	};
	const overtime = detail([], [ot]);
	assert.equal(overtime.trajectory[0].seconds_elapsed, 4987);
	assert.equal(playClock(overtime.trajectory[0]), "2OT · 16:53");
	assert.equal(getGameStatusText(overtime, game, null, false), "FINAL / 2OT");
	const attempt = { ...ot, periodDescriptor: { number: 5, periodType: "SO" } };
	const final = {
		...game,
		home: { ...game.home, score: 1 },
		away: { ...game.away, score: 0 },
	};
	const so = normalizeDetail(
		final,
		{ plays: [attempt, { ...attempt, eventId: 402, typeDescKey: "game-end" }] },
		[],
	);
	assert.equal(so.trajectory[0].home_score, 0);
	assert.equal(so.trajectory[1].home_score, 1);
	assert.equal(so.trajectory[1].seconds_elapsed, 3900);
	assert.equal(getAggregatedStats(so, final, null).home.shots, 0);
	assert.equal(getGameStatusText(so, final, null, false), "FINAL / SO");
	assert.equal(getGameStatusText(so, final, 0, false), "SO");
});
test("no future estimate or synthetic coin flip, even with a closing row", () => {
	const closing = row(0, 0.7, { prediction_stage: "closing" });
	const { trajectory } = detail([closing, row(3, 0.5)]);
	assert.deepEqual(
		trajectory.map((p) => p.home_win_prob),
		[null, null, 0.5, 0.5],
	);
	assert.deepEqual(
		trajectory.map((p) => p.probabilityState),
		["missing", "missing", "snapshot", "carried"],
	);
	assert.deepEqual(
		timeline({ trajectory })
			.points.filter((p) => p.y !== null)
			.map((p) => p.index),
		[2, 3],
	);
	assert.equal(trajectory[2].snapshotSpan, 3);
	assert.equal(trajectory[2].alignment, "event_count");
	assert.equal(trajectory[2].prediction.prediction_source, undefined);
	assert.equal(forecastPath(timeline(detail()).points, null), null);
});
test("timestamps and IDs choose deterministic, separate stages and approximate gaps", () => {
	const earlier = row(0, 0.6, {
		prediction_stage: "pregame",
		predicted_at: "2026-12-08T01:00:00+02:00",
	});
	const pregame = row(0, 0.4, { prediction_stage: "pregame" });
	const closing = row(0, 0.45, { prediction_stage: "closing" });
	const rows = [
		pregame,
		closing,
		earlier,
		row(2, 0.7, { id: "z" }),
		row(2, 0.2, { id: "a" }),
		row(4, 0.8),
		row(5, 1),
	];
	for (const ordered of [rows, rows.toReversed()]) {
		const data = detail(ordered);
		assert.equal(data.pregame, pregame);
		assert.equal(data.closing, closing);
		assert.deepEqual(
			data.trajectory.map((p) => p.home_win_prob),
			[0.4, 0.7, 0.7, 0.8],
		);
		assert.equal(data.trajectory[3].snapshotSpan, 2);
	}
});
test("stable IDs and verified rows win. Removed, backfilled and invalid rows stay out", () => {
	const live = row(1, 0.55, { event_id: 448, prediction_source: "live" });
	const data = detail([
		row(4, 0.7, { predicted_at: "2026-12-09T00:00:00Z" }),
		live,
		row(1, 0.3, { event_id: 999 }),
		row(1, 0.5, { model_version: "mock" }),
		row(2, 0.8, { prediction_source: "backfill" }),
		row(3, 1.3),
	]);
	assert.deepEqual(
		data.trajectory.map((p) => p.home_win_prob),
		[null, null, null, 0.55],
	);
	assert.equal(data.trajectory[3].alignment, "event_id");
});
test("prefer real closing lines, then most recent opening. Reject tracker placeholders", () => {
	const opening = {
		id: 1,
		is_closing: false,
		bookmaker: "Example",
		captured_at: "2026-12-07T00:00:00Z",
		home_moneyline: 1.9,
		away_moneyline: 2.1,
	};
	const later = { ...opening, id: 2, captured_at: "2026-12-08T00:00:00Z" };
	const closing = { ...opening, is_closing: true };
	const mocks = [
		"DefaultBookmaker",
		"DraftKings (Closing Fallback)",
		"DraftKings (Fallback)",
	].map((bookmaker) => ({ ...closing, bookmaker }));
	assert.equal(selectOdds(mocks), null);
	assert.equal(
		selectOdds([{ ...closing, is_placeholder: true }, opening]),
		opening,
	);
	assert.equal(selectOdds([...mocks, later, opening]), later);
	assert.equal(selectOdds([later, closing]), closing);
});

test("a result shows the pregame forecast, while a selected play keeps its own score, clock and provenance", () => {
	const pregame = row(0, 0.52, { prediction_stage: "pregame" });
	const goal = row(4, 0.26, { event_id: 448, prediction_source: "live" });
	const endpoint = {
		eventId: 999,
		typeDescKey: "game-end",
		periodDescriptor: { number: 3, periodType: "REG" },
	};
	const data = detail([pregame, goal, row(5, 0)], [...feed.plays, endpoint]);
	const result = scoreboardState(game, data, null, false);
	assert.equal(result.clock, "Final");
	assert.equal(result.pregame, true);
	assert.equal(result.prediction, pregame);
	assert.equal(scoreboardState(game, data, 4, false).prediction, pregame);
	const selected = scoreboardState(game, data, 3, false);
	assert.equal(selected.clock, playClock(data.trajectory[3]));
	assert.equal(selected.away, 1);
	assert.equal(selected.home, 0);
	assert.equal(selected.prediction, goal);
	assert.equal(selected.label, "Update · 4 plays");
	assert.equal(selected.pregame, false);
	assert.equal(
		scoreboardState(game, detail([goal]), null, false).prediction,
		null,
	);
});

test("scheduled, live and carried estimates stay distinct", () => {
	const pregame = row(0, 0.48, { prediction_stage: "pregame" });
	const upcoming = scoreboardState(
		{ ...game, status: "scheduled" },
		detail([pregame], []),
		null,
		false,
	);
	assert.equal(upcoming.upcoming, true);
	assert.equal(upcoming.prediction, pregame);
	const liveGame = {
		...game,
		status: "live",
		period: 2,
		clock: { timeRemaining: "15:12" },
	};
	const data = detail([row(2, 0.6)]);
	const current = scoreboardState(liveGame, data, null, true);
	assert.equal(current.live, true);
	assert.equal(current.clock, "P2 · 15:12");
	assert.equal(current.label, "Carried forward · Approximate");
	assert.equal(current.prediction.home_win_probability, 0.6);
	assert.equal(scoreboardState(liveGame, data, 0, true).prediction, null);
	assert.equal(
		scoreboardState(liveGame, data, 1, true).label,
		"Update · Approximate · 2 plays",
	);
});

test("the chart separates a final game's pregame comparison from a selected result", () => {
	const pregame = row(0, 0.52, { prediction_stage: "pregame" });
	const end = {
		eventId: 999,
		typeDescKey: "game-end",
		periodDescriptor: { number: 3, periodType: "REG" },
	};
	const data = detail([pregame, row(4, 0.26), row(5, 0)], [...feed.plays, end]);
	const read = (index) =>
		chartForecast(scoreboardState(game, data, index, false), index !== null);
	assert.deepEqual(read(null), {
		away: "48.0%",
		home: "52.0%",
		label: "Pregame",
		pregame: true,
	});
	assert.deepEqual(read(0), read(null));
	assert.deepEqual(read(3), {
		away: "74.0%",
		home: "26.0%",
		label: "Update · Approximate · 4 plays",
		pregame: false,
	});
	assert.deepEqual(read(4), {
		away: null,
		home: null,
		label: "Final",
		pregame: false,
	});
	const withoutOpening = scoreboardState(
		game,
		detail([row(4, 0.26)]),
		null,
		false,
	);
	assert.deepEqual(chartForecast(withoutOpening, false), {
		away: null,
		home: null,
		label: "Pregame estimate unavailable",
		pregame: true,
	});
});

test("chart readouts preserve missing, carried and near-certain estimates without rounding to a result", () => {
	const live = { ...game, status: "live" };
	const data = detail([row(2, 0.0002), row(4, 0.9998)]);
	const read = (index) =>
		chartForecast(scoreboardState(live, data, index, true), index !== null);
	assert.deepEqual(read(0), {
		away: null,
		home: null,
		label: "Unavailable",
		pregame: false,
	});
	assert.deepEqual(read(2), {
		away: ">99.9%",
		home: "<0.1%",
		label: "Carried forward · Approximate",
		pregame: false,
	});
	assert.equal(read(null).away, "<0.1%");
	assert.equal(read(null).home, ">99.9%");
});

test("the away step starts at the first actual estimate, holds through gaps and stops at the last play", () => {
	const plays = ["00:00", "05:00", "10:00", "15:00", "20:00"].map(
		(timeInPeriod, i) => ({
			eventId: i + 1,
			timeInPeriod,
			typeDescKey: i === 4 ? "game-end" : "hit",
			periodDescriptor: { number: 1, periodType: "REG" },
		}),
	);
	const data = detail([row(2, 0.75), row(4, 0.25), row(5, 0)], plays);
	const { points, periods } = timeline(data);
	assert.deepEqual(
		periods.map((p) => p.label),
		["P1", "P2", "P3"],
	);
	assert.deepEqual(
		points.map((p) => p.y),
		[null, 75, 75, 25, null],
	);
	const { path, area } = forecastPath(points, null);
	assert.equal(path, `M${points[1].x} 75 H${points[3].x} V25 H${points[4].x}`);
	assert.equal(area, `${path} V50 H${points[1].x} Z`);
	assert.equal(forecastPath(points.slice(0, 1), null), null);
	assert.equal(forecastPath(points.slice(0, 1), row(0, 0.25)).path, "M0 25 H0");
	assert.equal(
		forecastPath(points.slice(0, 2), null).path,
		`M${points[1].x} 75 H${points[1].x}`,
	);
});

test("time selection keeps missing goals, equal clock events, and IDs across feed corrections", () => {
	const goal = feed.plays.at(-1);
	const other = { ...goal, eventId: 200, typeDescKey: "faceoff" };
	const data = detail([], [goal, other]);
	const { points, goals } = timeline(data);
	assert.equal(goals.length, 1);
	assert.equal(goals[0].y, null);
	assert.equal(points[0].x, points[1].x);
	const x = points[0].x * 4;
	assert.equal(nearestPlay(points, x, 40, 400, 200), 1);
	assert.equal(nearestPlay(points, x + 21, 200, 400, 200), 0);
	const revised = detail([], [feed.plays[0], goal, other]);
	assert.equal(eventIndex(revised.trajectory, 448), 1);
	assert.equal(eventIndex(revised.trajectory, 999), null);
	assert.equal(eventIndex(revised.trajectory, null), null);
	assert.equal(scoreboardState(game, revised, 1, false).clock, "P2 · 16:03");
	assert.equal(getAggregatedStats(revised, game, 1).away.goals, 1);
});

test("chart changes require two adjacent live observations, never a pregame baseline", () => {
	const pregame = row(0, 0.5, { prediction_stage: "pregame" });
	const one = row(1, 0.75, {
		event_id: feed.plays[0].eventId,
		prediction_source: "live",
	});
	const two = row(2, 0.25, {
		event_id: feed.plays[1].eventId,
		prediction_source: "live",
	});
	const [first, second, third] = detail([pregame, one, two]).trajectory;
	assert.equal(playChange(first), null);
	assert.deepEqual(playChange(second, first), { from: 25, to: 75, delta: 50 });
	assert.equal(playChange(third, second), null);
	assert.equal(probabilityLabel(third), "Carried forward");
	for (const prior of [
		pregame,
		row(1, 0.52),
		{ ...one, prediction_source: null },
	]) {
		const [previous, current] = detail([prior, two]).trajectory;
		assert.equal(playChange(current, previous), null);
	}
});

test("clocks count down and untimed shootout plays remain individually navigable", () => {
	const ot = {
		eventId: 41,
		typeDescKey: "hit",
		timeInPeriod: "02:01",
		periodDescriptor: { number: 4, periodType: "OT" },
	};
	const so = {
		...ot,
		eventId: 42,
		periodDescriptor: { number: 5, periodType: "SO" },
	};
	const data = detail([], [ot, so, { ...so, eventId: 43 }]);
	const { points, periods } = timeline(data);
	assert.deepEqual(
		periods.map((p) => p.label),
		["P1", "P2", "P3", "OT", "SO"],
	);
	assert.equal(playClock(points[0].play), "OT · 02:59");
	assert.equal(playClock(points[1].play), "SO");
	assert.ok(points[0].x < points[1].x && points[1].x < points[2].x);
	assert.equal(points[2].x, 100);
	const playoff = normalizeDetail(game, { gameType: 3, plays: [ot] }, []);
	assert.equal(playClock(playoff.trajectory[0]), "OT · 17:59");
	const unknown = detail([], [{ ...ot, timeInPeriod: undefined }]);
	assert.equal(playClock(unknown.trajectory[0]), "OT");
	const live = { ...game, status: "live", period: 4, period_type: "OT" };
	assert.equal(scoreboardState(live, playoff, 0, true).live, false);
	assert.equal(getGameStatusText(playoff, live, 0, true), "OT");
});

test("a hidden overtime winner does not change the visible timeline or become a forecast", () => {
	const otGoal = {
		eventId: 50,
		typeDescKey: "goal",
		periodDescriptor: { number: 4, periodType: "OT" },
		timeRemaining: "02:51",
		details: { eventOwnerTeamId: game.away.id, awayScore: 3, homeScore: 2 },
	};
	const first = feed.plays[0];
	const data = detail([row(1, 0.48), row(2, 0)], [first, otGoal]);
	const visible = timeline(data, 0);
	assert.equal(visible.periods.length, 3);
	assert.equal(visible.points.length, 1);
	assert.equal(visible.goals.length, 0);
	const { points, goals } = timeline(data);
	assert.equal(goals[0].winningGoal, true);
	assert.equal(goals[0].y, 0);
	assert.equal(
		forecastPath(points, null).path,
		`M${points[0].x} 48 H${points[1].x}`,
	);
	const homeWinner = detail(
		[],
		[
			first,
			{
				...otGoal,
				details: { eventOwnerTeamId: game.home.id, awayScore: 2, homeScore: 3 },
			},
		],
	);
	assert.equal(timeline(homeWinner).goals[0].y, 100);
	const so = detail(
		[],
		[first, { ...otGoal, periodDescriptor: { number: 5, periodType: "SO" } }],
	);
	assert.deepEqual(timeline(so, 0).periods, visible.periods);
});

test("Replay opens on the first goal, honors other plays and fails closed for missing hidden moments", () => {
	const { trajectory } = detail();
	const goal = trajectory[3];
	assert.equal(momentIndex(trajectory, null, "replay", false), 3);
	assert.equal(momentIndex(trajectory.slice(0, 3), null, "replay", false), 0);
	assert.equal(momentIndex([], 448, "replay", true), null);
	for (const view of ["timeline", "shots", "replay"]) {
		assert.equal(momentIndex(trajectory, trajectory[1].eventId, view, true), 1);
		assert.equal(momentIndex(trajectory, 9999, view, true), 0);
		assert.equal(momentIndex(trajectory, null, view, true), 0);
		assert.equal(
			momentIndex(trajectory.slice(2), goal.eventId, view, false),
			1,
		);
	}
	assert.equal(nextGoal(trajectory, 0), 3);
	assert.equal(nextGoal(trajectory.slice(0, 3), 0), 2);
	assert.equal(nextGoal(trajectory, 3), 3);
	for (const name of ["New York Rangers", "New York Islanders"]) {
		assert.equal(
			replayTitle({ ...game, away: { ...game.away, name } }, goal),
			`Leonard opens the scoring for ${name}`,
		);
	}
	assert.equal(
		replayTitle(game, goal),
		"Leonard opens the scoring for Washington",
	);
	assert.equal(
		replayTitle(game, { ...goal, home_score: 2 }),
		"Leonard puts Washington on the board",
	);
	assert.equal(
		replayTitle(game, { ...goal, home_score: 1 }),
		"Leonard ties it for Washington",
	);
	assert.equal(
		replayTitle(game, {
			...goal,
			scorerId: null,
			scorerName: null,
			scorerLastName: null,
		}),
		"Goal for Washington Capitals",
	);
	assert.equal(situation(goal), "Power play");
	assert.equal(situation({ ...goal, situationCode: "1551" }), "Even strength");
	assert.equal(situation({ ...goal, situationCode: "1560" }), "Empty net");
	assert.equal(situation({ ...goal, situationCode: null }), null);
});

test("Replay ranks observed percentage point swings and skips gaps, results and mismatched models", () => {
	const rows = [0.5, 0.6, 0.25, 0.25].map((prob, i) =>
		row(i + 1, prob, {
			event_id: feed.plays[i].eventId,
			prediction_source: "live",
		}),
	);
	const plays = detail(rows).trajectory;
	assert.deepEqual(biggestSwings(plays), [
		{ index: 2, delta: 35 },
		{ index: 1, delta: -10 },
	]);
	assert.deepEqual(biggestSwings(plays.slice(0, 2)), [
		{ index: 1, delta: -10 },
	]);
	for (const override of [
		{ event_id: null },
		{ event_id: 999 },
		{ event_count: 12 },
		{ prediction_source: null },
		{ prediction_source: "reconstructed" },
		{ model_version: "v2" },
	]) {
		const revised = rows.map((r, i) => (i === 1 ? { ...r, ...override } : r));
		assert.deepEqual(biggestSwings(detail(revised).trajectory), []);
	}
	for (const model of ["", "reconstructed-v1"]) {
		assert.deepEqual(
			biggestSwings(
				detail(rows.map((r) => ({ ...r, model_version: model }))).trajectory,
			),
			[],
		);
	}
	assert.deepEqual(
		biggestSwings([plays[0], { ...plays[1], event_type: "GAME-END" }]),
		[],
	);
	assert.deepEqual(biggestSwings(detail().trajectory), []);
});
