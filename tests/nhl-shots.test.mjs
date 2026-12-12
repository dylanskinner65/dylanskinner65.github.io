import assert from "node:assert/strict";
import test from "node:test";
import {
	nearestShot,
	shotForPlay,
	shotsThrough,
} from "../src/features/nhl/utils/shots.ts";

const game = { home: { id: 23 }, away: { id: 15 } };
const attempt = {
	event_type: "SHOT-ON-GOAL",
	period_type: "REG",
	homeTeamDefendingSide: "left",
	shootingTeamId: 23,
	xCoord: 86,
	yCoord: 4,
};
const shot = (fields) => shotForPlay(game, { ...attempt, ...fields }, 0);

test("rotate both axes by the recorded end and measure to the attacking goal", () => {
	assert.deepEqual(shot({}).point, { x: 86, y: -4 });
	assert.equal(shot({}).distance, 5);
	const away = shot({ shootingTeamId: 15, homeTeamDefendingSide: "right" });
	assert.deepEqual(away.point, { x: -86, y: 4 });
	assert.equal(away.distance, 5);
	const long = shot({ shootingTeamId: 15 });
	assert.equal(long.point.x, 86);
	assert.equal(long.distance, 175);
	assert.equal(shot({ xCoord: 0, yCoord: 0 }).distance, 89);
});

test("unlocated attempts remain inspectable without inventing a position or distance", () => {
	for (const fields of [
		{ xCoord: null },
		{ yCoord: Number.NaN },
		{ xCoord: Number.POSITIVE_INFINITY },
		{ xCoord: 99, yCoord: 40 },
		{ homeTeamDefendingSide: null },
		{ shootingTeamId: 999 },
	]) {
		assert.equal(shot(fields).point, null);
		assert.equal(shot(fields).distance, null);
	}
});

test("opposing and teammate blocks use shooting team and block location only", () => {
	for (const blockingTeamId of [23, 15]) {
		const block = shot({
			event_type: "BLOCKED-SHOT",
			owner: "away",
			blockingTeamId,
		});
		assert.equal(block.side, "home");
		assert.equal(block.outcome, "Blocked");
		assert.deepEqual(block.point, { x: 86, y: -4 });
		assert.equal(block.distance, null);
	}
});

test("replay is inclusive, preserves coincident attempts and original indices, and skips shootouts", () => {
	const plays = [
		{ event_type: "FACEOFF" },
		attempt,
		{ ...attempt, event_type: "MISSED-SHOT" },
		{ ...attempt, event_type: "GOAL", period_type: "OT" },
		{ ...attempt, event_type: "GOAL", period_type: "SO" },
	];
	assert.deepEqual(shotsThrough(game, plays, 0), []);
	assert.deepEqual(
		shotsThrough(game, plays, 2).map((s) => s.index),
		[1, 2],
	);
	assert.deepEqual(
		shotsThrough(game, plays, null).map((s) => s.outcome),
		["Saved", "Missed", "Goal"],
	);
});

test("rink hit testing picks the closest mark, breaks ties by paint order and ignores distant taps", () => {
	const a = shot({ xCoord: 80 });
	const b = shot({ xCoord: 82 });
	const stack = [a, b, shot({ xCoord: null })];
	assert.equal(nearestShot(stack, 80.25, -4, 5), a);
	assert.equal(nearestShot(stack, 81, -4, 5), b);
	assert.equal(nearestShot(stack, 83, -4, 5), b);
	assert.equal(nearestShot(stack, 0, 0, 5), undefined);
	assert.equal(nearestShot([a, { ...a, index: 3 }], 80, -4, 5).index, 3);
});
