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
const { normalizeDetail, normalizeGame } = await import(
	"../src/features/nhl/utils/normalize.ts"
);
const { getAggregatedStats, getGameStatusText, getCoordinates, playClock } =
	await import("../src/features/nhl/utils/plays.ts");
const { selectOdds } = await import("../src/features/nhl/utils/predictions.ts");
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
	assert.equal(playClock(overtime.trajectory[0]), "2OT · 03:07");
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
		getCoordinates(trajectory).map((c) => c.idx),
		[2, 3],
	);
	assert.equal(trajectory[2].snapshotSpan, 3);
	assert.equal(trajectory[2].alignment, "event_count");
	assert.equal(trajectory[2].prediction.prediction_source, undefined);
	assert.deepEqual(getCoordinates(detail().trajectory), []);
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
	assert.equal(selectOdds([...mocks, later, opening]), later);
	assert.equal(selectOdds([later, closing]), closing);
});
