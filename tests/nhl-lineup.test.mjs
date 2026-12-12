import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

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
const { normalizeGame, normalizeDetail } = await import(
	"../src/features/nhl/utils/normalize.ts"
);
const { loadIceReports } = await import("../src/features/nhl/api/lineup.ts");
const { lineup } = await import("../src/features/nhl/utils/lineup.ts");
hook.deregister();

// NJD at BOS, first period. Use sweater numbers as local fixture IDs,
// offset by 100 for Boston, and shorten the earlier play and shift history.
function roster(teamId, numbers) {
	return numbers.map((sweaterNumber) => ({
		teamId,
		sweaterNumber,
		playerId: sweaterNumber + (teamId === 6 ? 100 : 0),
		lastName: {
			default:
				{ 71: "Siegenthaler", 5: "Dillon", 73: "McAvoy" }[sweaterNumber] ??
				String(sweaterNumber),
		},
		positionCode: [1, 37].includes(sweaterNumber) ? "G" : "C",
		headshot: "https://assets.nhle.com/mugs/nhl/20262027/BOS/8479325.png",
	}));
}

function play(
	eventId,
	typeDescKey,
	timeInPeriod,
	details,
	situationCode = "1551",
) {
	return {
		eventId,
		typeDescKey,
		timeInPeriod,
		periodDescriptor: { number: 1, periodType: "REG" },
		situationCode,
		details,
	};
}

const shot = { eventOwnerTeamId: 6, shootingPlayerId: 173, goalieInNetId: 37 };
const { game, feed } = normalizeGame({
	id: "2026020514",
	status: "final",
	home_team: "Boston Bruins",
	away_team: "New Jersey Devils",
	play_by_play: {
		awayTeam: { id: 1, abbrev: "NJD" },
		homeTeam: { id: 6, abbrev: "BOS" },
		rosterSpots: [
			...roster(1, [16, 47, 52, 37, 13, 29, 7, 71, 5]),
			...roster(6, [11, 18, 39, 10, 73, 1, 44, 51, 93, 6, 27]),
		],
		plays: [
			play(92, "hit", "01:10", { eventOwnerTeamId: 6, hittingPlayerId: 173 }),
			play(95, "blocked-shot", "01:25", {
				...shot,
				eventOwnerTeamId: 1,
				blockingPlayerId: 7,
			}),
			play(109, "missed-shot", "01:27", shot),
			play(111, "shot-on-goal", "01:30", shot),
			play(137, "penalty", "05:52", {
				eventOwnerTeamId: 1,
				descKey: "tripping",
				duration: 2,
				committedByPlayerId: 71,
			}),
			play(
				143,
				"penalty",
				"06:00",
				{
					eventOwnerTeamId: 1,
					descKey: "high-sticking",
					duration: 2,
					committedByPlayerId: 5,
				},
				"1451",
			),
			play(
				150,
				"goal",
				"07:19",
				{
					eventOwnerTeamId: 6,
					scoringPlayerId: 173,
					goalieInNetId: 37,
					assist1PlayerId: 139,
					assist2PlayerId: 110,
				},
				"1351",
			),
			play(
				151,
				"faceoff",
				"07:19",
				{ eventOwnerTeamId: 6, winningPlayerId: 193, losingPlayerId: 13 },
				"1451",
			),
		],
	},
});
const detail = normalizeDetail(game, feed, []);
const goalIndex = detail.trajectory.findIndex((p) => p.eventId === 150);
const goal = [16, 47, 52, 37];
const bruins = [11, 18, 39, 10, 73, 1];
const cell = (value) => `<td class=" + bborder">${value}</td>`;
const ice = (numbers) =>
	`<table><tr>${numbers.map((n) => `<td><font title="Player">${n}</font></td>`).join("")}</tr></table>`;
function row(id, code, description, away, home) {
	return `<tr id="PL-${id}">${[id, 1, "PP", "7:19<br>12:41", code, description, ice(away), ice(home)].map(cell).join("")}</tr>`;
}
const scoring = row(
	33,
	"GOAL",
	"BOS #73 MCAVOY(2), Wrist<br>Assists: #39 GEEKIE; #10 PETERKA",
	goal,
	bruins,
);
const faceoff = row(
	34,
	"FAC",
	"BOS won Neu. Zone - NJD #13 HISCHIER vs BOS #93 MINTEN",
	[13, 29, 7, 71, 37],
	[44, 51, 93, 6, 27, 1],
);
function shifts(number, entries, total) {
	const tr = (cells) => `<tr class="oddColor">${cells.map(cell).join("")}</tr>`;
	return `<td class="playerHeading + border">${number} PLAYER</td>
	${entries.map(([from, to, duration], i) => tr([i + 1, 1, `${from} / 0:00`, `${to} / 0:00`, duration, "G"])).join("")}
	${tr(["TOT", entries.length, "", total, "", "", ""])}`;
}
const files = {
	PL: scoring + faceoff,
	TV: shifts(37, [["0:00", "20:00", "20:00"]], "20:00"),
	TH:
		shifts(
			73,
			[
				["0:00", "2:25", "2:25"],
				["5:52", "7:19", "1:27"],
			],
			"3:52",
		) + shifts(93, [["7:19", "8:19", "1:00"]], "1:00"),
};

async function load(t, overrides = {}) {
	const controller = new AbortController();
	const docs = { ...files, ...overrides };
	const requests = t.mock.method(
		globalThis,
		"fetch",
		async (url, { signal, credentials }) => {
			assert.equal(signal.aborted, false);
			assert.equal(credentials, "omit");
			const code = url.match(
				/^https:\/\/www\.nhl\.com\/scores\/htmlreports\/20262027\/(PL|TH|TV)020514\.HTM$/,
			)?.[1];
			const html = docs[code];
			return html == null
				? new Response("", { status: 404 })
				: new Response(html);
		},
	);
	const reports = await loadIceReports(game.game_id, controller.signal);
	assert.equal(requests.mock.callCount(), 3);
	return reports;
}
const find = (team, n) => team.players.find((p) => p.number === n);

test("e150 counts through the goal with the departing shifts and two active minors", async (t) => {
	const reports = await load(t);
	const { mode, home, away } = lineup(game, detail, reports, goalIndex);
	assert.equal(mode, "play");
	assert.deepEqual(
		away.players.map((p) => p.number),
		goal,
	);
	assert.deepEqual(away.penalties, [
		{ name: "Siegenthaler", reason: "tripping", minutes: 2 },
		{ name: "Dillon", reason: "high sticking", minutes: 2 },
	]);
	const p = find(home, 73);
	assert.deepEqual(
		[p.goals, p.shots, p.attempts, p.hits, p.toi, p.shift, p.credit],
		[1, 2, 4, 1, 232, 87, "Goal"],
	);
	assert.deepEqual(
		home.players.filter((p) => p.credit === "Assist").map((p) => p.number),
		[39, 10],
	);
	const goalie = find(away, 37);
	assert.deepEqual(
		[goalie.saves, goalie.against, goalie.toi, goalie.shift],
		[1, 2, 439, 439],
	);
	assert.equal(find(home, 10).toi, null);
});

test("e151 at the same clock uses the new skaters, faceoff result and continuing goalie shift", async (t) => {
	const reports = await load(t);
	const { home, away } = lineup(game, detail, reports, goalIndex + 1);
	assert.equal(find(home, 73), undefined);
	const winner = find(home, 93);
	assert.deepEqual(
		[winner.shift, winner.toi, winner.wins, winner.credit],
		[0, 0, 1, null],
	);
	assert.equal(find(away, 13).losses, 1);
	assert.equal(find(away, 37).shift, 439);
	assert.deepEqual(away.penalties, []);
});

test("a player can arrive at the play but a contradictory shift rules out the lineup", async (t) => {
	const reports = await load(t);
	const shifts = reports.home.byNumber[73];
	shifts[1] = { start: 439, end: 470 };
	const arriving = lineup(game, detail, reports, goalIndex);
	assert.equal(find(arriving.home, 73).shift, 0);
	shifts[1] = { start: 440, end: 470 };
	assert.equal(lineup(game, detail, reports, goalIndex).mode, "unavailable");
	// An incomplete report supplies no contradictory evidence.
	reports.home.through = 438;
	assert.equal(lineup(game, detail, reports, goalIndex).mode, "play");
});

test("delayed penalties can name only the team in the play report", async (t) => {
	const plays = [
		play(148, "delayed-penalty", "07:19", { eventOwnerTeamId: 1 }, "1351"),
	];
	const data = normalizeDetail(game, { ...feed, plays }, []);
	const reports = await load(t, { PL: row(32, "DELPEN", "NJD", goal, bruins) });
	assert.equal(lineup(game, data, reports, 0).mode, "play");
});

test("no selection keeps the whole roster and ignores shootout scoring, even without PL", async (t) => {
	const reports = await load(t, { PL: null, TV: null });
	const shootout = {
		...feed.plays[goalIndex],
		eventId: 777,
		periodDescriptor: { number: 5, periodType: "SO" },
	};
	const final = normalizeDetail(
		game,
		{ ...feed, plays: [...feed.plays, shootout] },
		[],
	);
	const box = lineup(game, final, reports, null);
	assert.equal(box.mode, "box");
	assert.equal(
		box.away.players.length + box.home.players.length,
		feed.rosterSpots.length,
	);
	assert.equal(find(box.home, 73).toi, 232);
	assert.equal(find(box.home, 93).toi, 60);
	assert.equal(find(box.home, 73).shift, null);
	assert.equal(find(box.home, 73).credit, null);
	assert.equal(find(box.home, 73).goals, 1);
	assert.equal(find(box.home, 10).assists, 1);
	assert.equal(find(box.away, 37).against, 2);
	assert.equal(find(box.away, 37).toi, null);
	assert.equal(lineup(game, final, reports, goalIndex).mode, "unavailable");
	assert.equal(lineup(game, final, undefined, null).mode, "box");
});

test("conflicting identities, incomplete lineups, duplicate rows and stale games stay unavailable", async (t) => {
	for (const PL of [
		scoring + scoring,
		scoring.replace("BOS #73", "NJD #73"),
		scoring.replace("#73", "#39"),
		scoring.replace("7:19", "7:20"),
		scoring.replace(">47</font>", ">52</font>"),
		scoring.replace(">47</font>", "</font>"),
	]) {
		const reports = await load(t, { PL });
		assert.equal(lineup(game, detail, reports, goalIndex).mode, "unavailable");
	}
	const reports = await load(t);
	assert.equal(
		lineup(game, detail, { ...reports, gameId: 123 }, goalIndex).mode,
		"unavailable",
	);
	assert.equal(lineup(game, detail, reports, 1000).mode, "unavailable");
});

test("damaged shifts and uncertain calls leave times and penalty details out", async (t) => {
	const reports = await load(t, {
		TH: files.TH.replace("3:52", "3:53"),
		TV: null,
	});
	const changed = structuredClone(detail);
	changed.trajectory[goalIndex - 1].penalty.minutes = 4;
	const { home, away } = lineup(game, changed, reports, goalIndex);
	assert.equal(find(home, 73).toi, null);
	assert.equal(find(away, 37).shift, null);
	assert.deepEqual(away.penalties, []);
});

test("report size limits apply while reading, markup stays inert and aborts propagate", async (t) => {
	const reports = await load(t, {
		TH: files.TH + " ".repeat(1_000_001),
		PL: `<script>throw Error()</script><img src="bad">${files.PL}`,
	});
	assert.equal(reports.home, undefined);
	assert.equal(lineup(game, detail, reports, goalIndex).mode, "play");
	await assert.rejects(loadIceReports(game.game_id, AbortSignal.abort()), {
		name: "AbortError",
	});
});

test("a stalled report times out independently and an error page provides no shifts", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	t.mock.method(globalThis, "fetch", async (url, { signal }) => {
		if (url.includes("/TV"))
			return new Promise((_, reject) => {
				signal.addEventListener("abort", () => reject(signal.reason));
			});
		return new Response(url.includes("/PL") ? files.PL : "<html>Error</html>");
	});
	const pending = loadIceReports(game.game_id, new AbortController().signal);
	t.mock.timers.tick(10_000);
	const reports = await pending;
	assert.equal(reports.away, undefined);
	assert.equal(reports.home, undefined);
	assert.equal(lineup(game, detail, reports, goalIndex).mode, "play");
});

test("changing games cancels all three in-flight requests", async (t) => {
	const controller = new AbortController();
	let aborted = 0;
	t.mock.method(
		globalThis,
		"fetch",
		async (_, { signal }) =>
			new Promise((_, reject) => {
				signal.addEventListener("abort", () => {
					aborted++;
					reject(signal.reason);
				});
			}),
	);
	const pending = loadIceReports(game.game_id, controller.signal);
	controller.abort();
	await assert.rejects(pending, { name: "AbortError" });
	assert.equal(aborted, 3);
});

test("a whistle uses the outgoing shift, with no win yet for the next faceoff", async (t) => {
	const stop = play(149, "stoppage", "07:19", {}, "1351");
	const plays = [stop, feed.plays[goalIndex + 1]];
	const reports = await load(t, {
		PL: row(32, "STOP", "NET DISLODGED", goal, bruins) + faceoff,
	});
	const whistle = lineup(
		game,
		normalizeDetail(game, { ...feed, plays }, []),
		reports,
		0,
	);
	assert.equal(find(whistle.home, 73).shift, 87);
	assert.equal(find(whistle.home, 93), undefined);
	assert.equal(find(whistle.away, 37).toi, 439);
});

test("simultaneous penalties match by report order and player, with no fallback on a reversed report", async (t) => {
	const plays = [16, 47].map((n) =>
		play(
			n,
			"penalty",
			"07:19",
			{ eventOwnerTeamId: 1, committedByPlayerId: n },
			"1351",
		),
	);
	const calls = normalizeDetail(game, { ...feed, plays }, []);
	const a = row(28, "PENL", "NJD #16 BROWN", goal, bruins);
	const b = row(29, "PENL", "NJD #47 CHISHOLM", goal, [44, 51, 93, 6, 27, 1]);
	const reports = await load(t, { PL: a + b });
	assert.equal(find(lineup(game, calls, reports, 0).home, 73).shift, 87);
	assert.equal(find(lineup(game, calls, reports, 1).home, 73), undefined);
	const reversed = await load(t, { PL: b + a });
	assert.equal(lineup(game, calls, reversed, 0).mode, "unavailable");
});
