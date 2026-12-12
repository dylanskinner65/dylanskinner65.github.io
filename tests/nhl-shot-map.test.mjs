import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { runnerImport } from "vite";
import {
	nextMatchingShot,
	shotsThrough,
} from "../src/features/nhl/utils/shots.ts";

const {
	module: { searchShots, shotScope },
} = await runnerImport("./src/features/nhl/utils/shot-browser.ts", {
	resolve: { alias: { "@": resolve("src") } },
});

const {
	module: { ShotMap },
} = await runnerImport("./src/features/nhl/components/shot-map.tsx", {
	resolve: { alias: { "@": resolve("src") } },
});

const game = {
	game_id: 2026020514,
	status: "live",
	period: 3,
	clock: { timeRemaining: "08:05" },
	away: { id: 1, abbrev: "NJD" },
	home: { id: 6, abbrev: "BOS", name: "Boston Bruins" },
};
const shot = {
	period: 1,
	period_type: "REG",
	event_type: "SHOT-ON-GOAL",
	shootingTeamId: 6,
	homeTeamDefendingSide: "left",
	xCoord: 60,
	yCoord: 4,
};
const goal = { ...shot, event_type: "GOAL" };
const faceoff = { event_type: "FACEOFF", period: 1, timeRemaining: "20:00" };
const trajectory = [
	faceoff,
	{ ...goal, shootingTeamId: 1, timeRemaining: "17:04" },
	{ ...shot, event_type: "MISSED-SHOT", timeRemaining: "13:05" },
	{
		...goal,
		eventId: 150,
		shooterName: "Charlie McAvoy",
		timeRemaining: "12:41",
	},
	{ ...faceoff, timeRemaining: "12:41" },
	{ ...shot, timeRemaining: "12:12" },
	{ ...goal, period: 2, timeRemaining: "07:14", shooterName: "Later scorer" },
	{ ...shot, period: 3, timeRemaining: "17:08", xCoord: null },
].map((play, index) => ({ eventId: index + 10, ...play }));

function render(
	activeIndex,
	previewIndex = null,
	allowFullGame = true,
	plays = trajectory,
	findNextAttempt,
) {
	const html = renderToStaticMarkup(
		createElement(ShotMap, {
			game,
			trajectory: plays,
			findNextAttempt,
			activeIndex,
			previewIndex,
			allowFullGame,
			onSelectPlay() {},
		}),
	);
	const figure = html.match(/<figure.*?<\/figure>/s)[0];
	const caption = figure
		.match(/<figcaption.*?<\/figcaption>/s)[0]
		.replace(/<[^>]+>/g, "");
	const marks = [
		...figure.matchAll(
			/<title>([^<]+ · (?:Goal|Saved|Missed|Blocked))<\/title>/g,
		),
	].map((m) => m[1]);
	const enabled = (direction) => {
		const button = html.match(
			new RegExp(`<button[^>]*aria-label="${direction} attempt"[^>]*>`),
		)[0];
		return !button.includes("disabled=");
	};
	return {
		html,
		figure,
		caption,
		marks,
		previous: enabled("Previous"),
		next: enabled("Next"),
	};
}

test("the tying goal includes both goals and keeps later attempts inspectable", () => {
	const index = trajectory.findIndex((play) => play.eventId === 150);
	const { html, figure, caption, marks } = render(index);
	assert.match(figure, /Through P1 · 12:41 left/);
	assert.deepEqual(marks, [
		"P1 · 17:04 left · NJD · Unknown shooter · Goal",
		"P1 · 12:41 left · BOS · Charlie McAvoy · Goal",
	]);
	assert.match(caption, /NJD 1BOS 1/);
	assert.doesNotMatch(figure, /Later scorer|unmapped/);
	assert.match(html, /aria-haspopup="dialog"/);
	assert.match(
		html,
		/Browse shots · 5, selected P1 · 12:41 left · BOS · Charlie McAvoy · Goal/,
	);
	assert.match(html, /Attempt 2 of 5/);
	assert.doesNotMatch(html, /Inspect attempt|<option[^>]*>[^<]*McAvoy/);
	assert.match(html, /All shots/);
});

test("full game, first play, non-shot and shot pins use inclusive play order", () => {
	const full = render(null);
	assert.equal(full.marks.length, 4);
	assert.match(full.figure, /P3 · 08:05 left/);
	assert.match(full.figure, /4 mapped · 1 unmapped/);
	assert.match(full.caption, /NJD 1BOS 4/);
	assert.doesNotMatch(full.html, /All shots/);
	const opening = render(0);
	assert.deepEqual(opening.marks, []);
	assert.match(opening.figure, /Matches later in game/);
	assert.match(opening.html, /Browse shots · 5/);
	assert.equal(opening.next, true);
	assert.equal(opening.previous, false);
	assert.match(opening.caption, /NJD 0BOS 0/);
	assert.equal(render(4).marks.length, 2);
	assert.equal(render(5).marks.length, 3);
	assert.match(render(2).marks.at(-1), /Missed$/);
	const empty = render(0, null, true, [faceoff]);
	assert.match(empty.html, /No attempts yet/);
	assert.doesNotMatch(empty.figure, /Matches later in game/);
	assert.match(empty.html, /All shots/);
});

test("preview follows the chart without changing the pinned inspector or outcome", () => {
	const earlier = render(6, 2);
	assert.equal(earlier.marks.length, 1);
	assert.match(earlier.caption, /NJD 1BOS 0/);
	assert.match(earlier.figure, /Through P1 · 13:05 left/);
	assert.match(
		earlier.html,
		/Browse shots · 5, selected P2 · 07:14 left · BOS · Later scorer/,
	);
	assert.equal(render(3, 6).marks.length, 4);
	const unpinned = render(null, 0);
	assert.deepEqual(unpinned.marks, []);
	assert.doesNotMatch(unpinned.html, /All shots/);
});

test("Hide future caps the map and inspector even with unsliced input", () => {
	for (const [pin, preview] of [
		[3, null],
		[6, 3],
		[3, 6],
	]) {
		const { html, marks, next } = render(pin, preview, false);
		assert.equal(marks.length, 2);
		assert.match(html, /Browse shots · 2/);
		assert.equal(next, false);
		assert.doesNotMatch(
			html,
			/Full game|All shots|Later scorer|P2|P3|12:12|unmapped/,
		);
	}
	for (const pin of [null, 0]) {
		const empty = render(pin, null, false);
		assert.doesNotMatch(empty.html, /Browse shots|All shots|08:05|Full game/);
		assert.equal(empty.previous, false);
		assert.equal(empty.next, false);
	}
});

test("attempt buttons step in feed order across non-shots and include missing locations", () => {
	for (const [pin, previous, next] of [
		[null, true, true],
		[1, false, true],
		[4, true, true],
		[6, true, true],
		[7, true, false],
	]) {
		const result = render(pin);
		assert.equal(result.previous, previous);
		assert.equal(result.next, next);
	}
	const last = render(7);
	assert.match(last.html, /Attempt 5 of 5 · Location unavailable/);
	assert.equal(last.marks.length, 4);
});

test("preview keeps the pinned miss filter but hides its details and later plays", () => {
	const plays = [
		...trajectory,
		{
			...shot,
			event_type: "MISSED-SHOT",
			shooterName: "Secret shooter",
			shotType: "secret",
			period: 4,
		},
	];
	const result = render(8, 3, false, plays);
	assert.match(result.html, /<option selected="">All attempts/);
	assert.doesNotMatch(
		result.html,
		/Secret|secret|Through OT|Later scorer|P2|P3|08:05/,
	);
	assert.deepEqual(
		searchShots(game, shotsThrough(game, plays, 3), "secret"),
		[],
	);
});

test("search matches player, team, outcome, clock and period without changing identity", () => {
	const plays = [
		...trajectory,
		{
			...shot,
			period: 4,
			period_type: "OT",
			shooterName: "René",
			timeRemaining: null,
			xCoord: null,
			eventId: 301,
		},
		{
			...shot,
			period: 5,
			period_type: "SO",
			event_type: "MISSED-SHOT",
			shooterName: "Shootout",
			eventId: 302,
		},
	];
	const shots = shotsThrough(game, plays, null);
	const find = (query) =>
		searchShots(game, shots, query).map((s) => s.play.eventId);
	assert.deepEqual(find("  bOs 12:41 GoAL "), [150]);
	assert.deepEqual(find("mcavoy Bruins P1"), [150]);
	assert.deepEqual(find("Rene OT saved"), [301]);
	assert.deepEqual(find("Shootout"), []);
	assert.deepEqual(find("Missed"), [12]);
	const selected = render(9, null, true, plays);
	assert.doesNotMatch(
		selected.html,
		/Shootout|Through SO|<option selected="">All attempts/,
	);
	assert.match(selected.html, /Browse shots · 6/);
});

test("hidden forward stepping reveals only the next matching attempt in feed order", () => {
	const onTarget = (shot) =>
		shot.outcome === "Saved" || shot.outcome === "Goal";
	assert.equal(nextMatchingShot(game, trajectory, 1, onTarget), 3);
	assert.equal(nextMatchingShot(game, trajectory, 3, onTarget), 5);
	assert.equal(
		nextMatchingShot(game, trajectory, 3, (shot) => shot.outcome === "Goal"),
		6,
	);
	assert.equal(nextMatchingShot(game, trajectory, 6, onTarget), 7);
	assert.equal(nextMatchingShot(game, trajectory, 7, onTarget), undefined);
	assert.equal(
		nextMatchingShot(game, trajectory, 0, (shot) => shot.side === "away"),
		1,
	);
	assert.equal(
		shotScope(
			{
				...game,
				period: 4,
				period_type: "OT",
				clock: { timeRemaining: "03:21" },
			},
			null,
			true,
		),
		"OT · 03:21 left",
	);
});

test("the hidden stepper cannot signal a future match before a click", () => {
	const lookup = () => assert.fail("looked ahead while rendering");
	const pin = 3;
	const short = render(pin, null, false, trajectory.slice(0, pin + 1), lookup);
	const long = render(pin, null, false, trajectory, lookup);
	assert.equal(short.next, true);
	assert.equal(long.next, true);
	assert.equal(short.html, long.html);
});
