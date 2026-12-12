import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { runnerImport } from "vite";

const {
	module: { ShotMap },
} = await runnerImport("./src/features/nhl/components/shot-map.tsx", {
	resolve: { alias: { "@": resolve("src") } },
});

const game = {
	game_id: 2026020514,
	away: { id: 1, abbrev: "NJD" },
	home: { id: 6, abbrev: "BOS" },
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
];

function render(
	activeIndex,
	previewIndex = null,
	allowFullGame = true,
	plays = trajectory,
) {
	const html = renderToStaticMarkup(
		createElement(ShotMap, {
			game,
			trajectory: plays,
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
	return { html, figure, caption, marks };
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
	assert.match(html, /Full game · 5 attempts/);
	assert.match(html, /<option value="6">[^<]*Later scorer/);
	assert.match(html, /All shots/);
});

test("full game, first play, non-shot and shot pins use inclusive play order", () => {
	const full = render(null);
	assert.equal(full.marks.length, 4);
	assert.match(full.figure, /4 mapped · 1 unmapped/);
	assert.match(full.caption, /NJD 1BOS 4/);
	assert.doesNotMatch(full.html, /All shots/);
	const opening = render(0);
	assert.deepEqual(opening.marks, []);
	assert.match(opening.figure, /Matches later in game/);
	assert.match(opening.html, /Full game · 5 attempts/);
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
	assert.match(earlier.html, /<option value="6" selected=""/);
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
		const { html, marks } = render(pin, preview, false);
		assert.equal(marks.length, 2);
		assert.match(html, /Inspect 2 attempts/);
		assert.doesNotMatch(
			html,
			/Full game|All shots|Later scorer|P2|P3|12:12|unmapped/,
		);
	}
	assert.doesNotMatch(render(0, null, false).html, /Inspect attempt|All shots/);
});
