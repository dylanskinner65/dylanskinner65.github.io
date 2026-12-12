import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import fixture from "./fixtures/nhl-2026020485.json" with { type: "json" };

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
const { awayChange, playGroups, playTeam, playText } = await import(
	"../src/features/nhl/utils/play-feed.ts"
);
hook.deregister();

const { game, feed } = normalizeGame({
	id: String(fixture.id),
	status: "final",
	home_team: "Vancouver Canucks",
	away_team: "Washington Capitals",
	play_by_play: fixture,
});
const plays = (rows = []) => normalizeDetail(game, feed, rows).trajectory;
const prediction = (index, away, extra = {}) => ({
	id: String(index),
	prediction_stage: "in_game",
	prediction_source: "live",
	model_version: "test",
	event_id: feed.plays[index].eventId,
	event_count: index + 1,
	away_win_probability: away,
	home_win_probability: 1 - away,
	...extra,
});

test("periods sort numerically while goals retain the original trajectory indexes", () => {
	const trajectory = plays();
	assert.deepEqual(playGroups(trajectory, false), [
		[1, [0, 1, 2]],
		[2, [3]],
	]);
	assert.deepEqual(playGroups(trajectory, true), [[0, [3]]]);
	assert.deepEqual(playGroups(trajectory.slice(0, 3), true), []);
	assert.deepEqual(
		playGroups([{ period: 10 }, { period: 5 }, { period: 1 }], false),
		[
			[1, [2]],
			[5, [1]],
			[10, [0]],
		],
	);
});

test("play descriptions retain participants and use a separate team label", () => {
	const [shot, block, miss, goal] = plays();
	assert.equal(
		playText(shot),
		"Dylan Strome’s shot is saved by Leevi Meriläinen",
	);
	assert.equal(
		playText(block),
		"Martin Fehérváry’s shot is blocked by Arshdeep Bains",
	);
	assert.equal(playTeam({ ...block, owner: "home" }, game), "away");
	assert.equal(playText(miss), "Alex Tuch misses the net");
	assert.equal(
		playText(goal),
		"Ryan Leonard scores, assisted by Cole Hutson and Alex Tuch",
	);
	assert.equal(
		playText({ ...goal, scorerName: null, assists: [] }),
		"Player #8484186 scores",
	);
	assert.equal(
		playText({
			...shot,
			event_type: "UNKNOWN",
			description: "[WSH] [WSH] Delayed penalty",
		}),
		"Delayed penalty",
	);
	assert.equal(playTeam({ ...miss, owner: null }, game), null);
});

test("changes use away percentage points on both sides of 50% and suppress negative zero", () => {
	const [a, b, c, d] = plays([
		prediction(0, 0.48),
		prediction(1, 0.6),
		prediction(2, 0.499),
		prediction(3, 0.4989),
	]);
	assert.equal(awayChange(a), null);
	assert.equal(awayChange(b, a), "+12.0");
	assert.equal(awayChange(c, b), "-10.1");
	assert.equal(awayChange(d, c), "0.0");
	assert.equal(awayChange({ ...d, event_type: "GAME-END" }, c), null);
	assert.equal(awayChange({ ...d, period_type: "OT" }, c), null);
});

test("legacy counts, carried, unverified, mismatched or missing observations never imply a per-play change", () => {
	const [a, b, c, d] = plays([
		prediction(0, 0.4),
		prediction(2, 0.6),
		prediction(3, 0.7),
	]);
	assert.equal(awayChange(b, a), null);
	assert.equal(awayChange(c, b), null);
	assert.equal(awayChange(c, a), null);
	assert.equal(awayChange(d, c), "+10.0");
	for (const extra of [
		{ event_id: null },
		{ prediction_source: null },
		{ event_count: 7 },
		{ model_version: "other" },
	]) {
		const [first, second, third] = plays([
			prediction(0, 0.45),
			prediction(1, 0.5, extra),
			prediction(2, 0.55),
		]);
		assert.equal(awayChange(second, first), null);
		assert.equal(awayChange(third, second), null);
	}
	assert.equal(awayChange({ ...d, eventId: 999 }, c), null);
	assert.equal(awayChange(d, { ...c, eventId: 999 }), null);
	const [missing, observed] = plays([prediction(1, 0.5)]);
	assert.equal(awayChange(observed, missing), null);
});
