import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

// Compile the actual pure module in memory; no runner or new dependency needed.
const source = readFileSync(
	new URL("../src/features/nhl/utils/links.ts", import.meta.url),
	"utf8",
);
const { outputText } = ts.transpileModule(source, {
	compilerOptions: {
		module: ts.ModuleKind.ESNext,
		target: ts.ScriptTarget.ES2022,
	},
});
const links = await import(
	`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

test("ET dates cross UTC dates and use seasonal offsets", () => {
	assert.equal(links.nhlDate("2026-12-08T02:00:00Z"), "2026-12-07");
	assert.equal(links.nhlDate("2026-07-08T04:00:00Z"), "2026-07-08");
});
test("strict calendar validation", () => {
	for (const day of [
		"2026-02-29",
		"2026-04-31",
		"2026-13-01",
		"foo",
		"2026-1-01",
	])
		assert.equal(links.isNhlDate(day), false);
	assert.equal(links.isNhlDate("2024-02-29"), true);
	assert.equal(links.shiftNhlDate("2026-12-31", 1), "2027-01-01");
	assert.throws(() => links.nhlDayBounds("bad"));
});
test("ET day bounds handle both DST transitions", () => {
	assert.deepEqual(links.nhlDayBounds("2026-03-08"), {
		start: "2026-03-08T05:00:00.000Z",
		end: "2026-03-09T03:59:59.999Z",
	});
	assert.deepEqual(links.nhlDayBounds("2026-11-01"), {
		start: "2026-11-01T04:00:00.000Z",
		end: "2026-11-02T04:59:59.999Z",
	});
	assert.deepEqual(links.nhlDayBounds("2026-12-07"), {
		start: "2026-12-07T05:00:00.000Z",
		end: "2026-12-08T04:59:59.999Z",
	});
});
test("canonical game and stable event links", () => {
	assert.equal(
		links.gamePath("2026020485", "COL", "DAL"),
		"/live-nhl/game/2026020485/col-dal",
	);
	assert.equal(
		links.gamePath(2026020485, "COL", "DAL", 52),
		"/live-nhl/game/2026020485/col-dal?t=e52",
	);
	assert.equal(
		links.gamePath(2026020485, "COL", "DAL", 52, "shots"),
		"/live-nhl/game/2026020485/col-dal?t=e52&view=shots",
	);
	assert.equal(
		links.gamePath(2026020485, "COL", "DAL", undefined, "shots"),
		"/live-nhl/game/2026020485/col-dal?view=shots",
	);
	assert.equal(links.parseMoment("e52"), 52);
	for (const value of [null, "52", "e-1", "e1.2", "e9007199254740992"])
		assert.equal(links.parseMoment(value), null);
});
test("polling status accepts casing and in-progress spellings", () => {
	for (const status of [
		"LIVE",
		"live",
		"CRIT",
		"in_progress",
		"In-Progress",
		"in progress",
	])
		assert.equal(links.isLiveStatus(status), true);
	for (const status of ["final", "scheduled", ""])
		assert.equal(links.isLiveStatus(status), false);
});

test("moment shares carry Replay and spoiler settings without unrelated page state", () => {
	assert.equal(
		links.gamePath(2026020485, "WSH", "VAN", 862, "replay", true),
		"/live-nhl/game/2026020485/wsh-van?t=e862&view=replay&hide=1",
	);
	const original = new URLSearchParams("foo=a&t=e448&view=replay&hide=1");
	assert.equal(
		links.gameSearch("shots", 862, true, original),
		"?foo=a&t=e862&view=shots&hide=1",
	);
	assert.equal(
		links.gameSearch("timeline", 862, true, original),
		"?foo=a&t=e862&hide=1",
	);
	assert.equal(
		links.gameSearch("replay", undefined, false, original),
		"?foo=a&view=replay",
	);
	assert.equal(original.get("t"), "e448");
});
