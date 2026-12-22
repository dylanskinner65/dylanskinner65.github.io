import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";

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
const {
	loadCalendar,
	loadGameDates,
	loadSlate,
	loadGame,
	loadNearbyDates,
	sameGap,
} = await import("../src/features/nhl/api/games.ts");
const { comparisonModel } = await import(
	"../src/features/nhl/utils/predictions.ts"
);
const { matchup } = await import("../src/features/nhl/utils/matchup.ts");
const {
	atNextNhlMidnight,
	checkedTime,
	scheduleStaleTime,
	pollInterval,
	dateLabel,
	nearbyDays,
	scheduleLabel,
	weekOf,
	shiftMonth,
} = await import("../src/features/nhl/utils/dates.ts");
const {
	calendarStatus,
	gameCount,
	monthOf,
	scheduleStatus,
	scheduleSummary,
	syncLabel,
} = await import("../src/features/nhl/utils/calendar.ts");
hook.deregister();

const signal = new AbortController().signal;
const game = {
	id: "2026020485",
	home_team: "Vancouver Canucks",
	away_team: "Washington Capitals",
	status: "final",
	game_date: "2026-12-08T02:00:00Z",
};

// Exercise the installed Supabase client, including its Content-Range parsing.
function fixture(tables, cap = 1000) {
	const requests = [];
	const db = createClient("https://fixture.test", "fixture", {
		auth: { persistSession: false },
		global: {
			async fetch(url, options) {
				const { pathname, searchParams } = new URL(url);
				const table = pathname.split("/").at(-1);
				if (pathname.includes("/rpc/"))
					return Response.json({ code: "PGRST202" }, { status: 404 });
				const all = tables[table];
				const start = Number(searchParams.get("offset"));
				const rows = all.slice(start, start + cap);
				const headers = new Headers(options.headers);
				requests.push({ table, searchParams, headers, start });
				const range = rows.length ? `${start}-${start + rows.length - 1}` : "*";
				return Response.json(rows, {
					status: rows.length < all.length ? 206 : 200,
					headers: { "Content-Range": `${range}/${all.length}` },
				});
			},
		},
	});
	return { db, requests };
}

test("successful checks use Eastern dates and keep seconds for live status and accessibility", () => {
	const at = Date.parse("2026-12-23T01:54:15Z");
	const check = checkedTime(at, false, "2026-12-22");
	assert.equal(check.iso, "2026-12-23T01:54:15.000Z");
	assert.equal(check.short, "8:54 PM ET");
	assert.match(check.full, /December 22, 2026.*8:54:15 PM EST/);
	assert.equal(checkedTime(at, true, "2026-12-22").short, "8:54:15 PM ET");
	assert.equal(
		checkedTime(at, false, "2026-12-23").short,
		"Dec 22, 8:54 PM ET",
	);
	const summer = checkedTime(
		Date.parse("2026-06-23T04:01:04Z"),
		false,
		"2026-06-23",
	);
	assert.equal(summer.short, "12:01 AM ET");
	assert.match(summer.full, /12:01:04 AM EDT/);
});

test("pregame polling approaches puck drop, follows late starts and stops at final", () => {
	const scheduled = { status: "scheduled", start_time: game.game_date };
	const start = Date.parse(game.game_date);
	assert.equal(pollInterval(scheduled, start - 120 * 86400000), false);
	assert.equal(pollInterval(scheduled, start - 3600001), 300000);
	assert.equal(pollInterval(scheduled, start - 3600000), 300000);
	assert.equal(pollInterval(scheduled, start - 25000), 25000);
	assert.equal(pollInterval(scheduled, start + 60000), 15000);
	assert.equal(pollInterval(scheduled, start + 7 * 3600000), false);
	assert.equal(
		pollInterval({ ...scheduled, status: "live" }, start + 7 * 3600000),
		15000,
	);
	for (const status of ["FUT", "PRE", "live", "CRIT", "in_progress"])
		assert.equal(pollInterval({ ...scheduled, status }, start), 15000);
	for (const status of ["OFF", "final", "cancelled", "postponed"])
		assert.equal(pollInterval({ ...scheduled, status }, start), false);
});

test("an early Eastern midnight timer rechecks the corrected clock and wakes once", (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const midnight = Date.parse("2026-12-15T05:00:00Z");
	let now = midnight - 3600000;
	t.mock.method(Date, "now", () => now);
	const wake = t.mock.fn();
	const cancel = atNextNhlMidnight("2026-12-14", wake);
	// One elapsed hour, but the wall clock was corrected back a second.
	now = midnight - 1000;
	t.mock.timers.tick(3600000);
	assert.equal(wake.mock.callCount(), 0);
	now = midnight;
	t.mock.timers.tick(1000);
	assert.equal(wake.mock.callCount(), 1);
	t.mock.timers.tick(3600000);
	assert.equal(wake.mock.callCount(), 1);
	cancel();
});

test("cancelling updates clears a rearmed Eastern midnight timer", (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const midnight = Date.parse("2026-03-09T04:00:00Z");
	let now = midnight - 2000;
	t.mock.method(Date, "now", () => now);
	const wake = t.mock.fn();
	const cancel = atNextNhlMidnight("2026-03-08", wake);
	now = midnight - 1000;
	t.mock.timers.tick(2000);
	cancel();
	now = midnight;
	t.mock.timers.tick(1000);
	assert.equal(wake.mock.callCount(), 0);
});

test("a hidden game or slate is stale after 15 seconds near puck drop", () => {
	const scheduled = {
		...game,
		status: "scheduled",
		start_time: game.game_date,
	};
	const start = Date.parse(scheduled.start_time);
	for (const games of [[scheduled], [game, scheduled]]) {
		assert.equal(scheduleStaleTime(games, start - 3600000), 300000);
		assert.equal(scheduleStaleTime(games, start - 290000), 15000);
		assert.equal(scheduleStaleTime(games, start - 150000), 15000);
		assert.equal(scheduleStaleTime(games, start + 5000), 15000);
		assert.equal(scheduleStaleTime(games, start + 7 * 3600000), 300000);
	}
	assert.equal(scheduleStaleTime([{ ...scheduled, status: "live" }]), 15000);
	assert.equal(scheduleStaleTime([game]), 300000);
	assert.equal(scheduleStaleTime([]), 300000);
});

test("scheduled games begin slow polling at Eastern midnight even across DST", () => {
	for (const [start, midnight] of [
		["2026-12-17T00:00:00Z", "2026-12-16T05:00:00Z"],
		["2026-03-08T23:00:00Z", "2026-03-08T05:00:00Z"],
		["2026-11-02T04:59:00Z", "2026-11-01T04:00:00Z"],
	]) {
		const scheduled = { status: "scheduled", start_time: start };
		assert.equal(pollInterval(scheduled, Date.parse(midnight) - 1), false);
		assert.equal(pollInterval(scheduled, Date.parse(midnight)), 300000);
	}
});

test("nearest games use actual Eastern dates past the API cap, including across seasons", async () => {
	const { db, requests } = fixture({
		games: [
			...Array(1001).fill({ game_date: "2026-06-08T03:00:00Z" }),
			{ game_date: "2026-10-03T00:00:00Z" },
			game,
		],
	});
	const days = await loadGameDates(db, signal);
	assert.deepEqual(days, ["2026-06-07", "2026-10-02", "2026-12-07"]);
	assert.deepEqual(
		requests.map((request) => request.start),
		[0, 1000],
	);
	assert.equal(requests[0].searchParams.get("order"), "game_date.asc,id.asc");
	assert.equal(requests[0].searchParams.get("select"), "game_date");
	assert.deepEqual(nearbyDays(days, "2026-07-15"), {
		previous: "2026-06-07",
		next: "2026-10-02",
	});
	assert.equal(nearbyDays(days, "2027-01-01").next, undefined);
	assert.equal(dateLabel(days[0]), "Jun 7, 2026");
});

test("slates keep team, clock and shootout information without downloading full feeds", async () => {
	const { db, requests } = fixture({
		games: [
			{
				...game,
				homeTeam: { abbrev: "VAN", id: 23, score: 2, darkLogo: "dark.svg" },
				venue: { default: "Rogers Arena" },
				clock: { timeRemaining: "00:00" },
				periodDescriptor: null,
				lastPeriod: { number: 5, periodType: "SO" },
			},
		],
	});
	const [item] = await loadSlate(db, "2026-11-01", signal);
	const params = requests[0].searchParams;
	assert.equal(params.get("order"), "game_date.asc,id.asc");
	assert.deepEqual(params.getAll("game_date"), [
		"gte.2026-11-01T04:00:00.000Z",
		"lte.2026-11-02T04:59:59.999Z",
	]);
	const fields = params.get("select").split(",");
	assert.ok(!fields.includes("play_by_play") && !fields.includes("*"));
	assert.ok(
		fields.includes("lastPeriod:play_by_play->plays->-1->periodDescriptor"),
	);
	assert.equal(item.period_type, "SO");
	assert.equal(item.period, 5);
	assert.equal(item.home.darkLogo, "dark.svg");
	assert.match(item.away.logo, /WSH_light.svg$/);
	assert.match(item.away.darkLogo, /WSH_dark.svg$/);
	assert.equal(item.home.score, 2);
	assert.equal(item.venue, "Rogers Arena");
	assert.equal(item.clock.timeRemaining, "00:00");
});

test("a server cap below the requested limit cannot hide the latest prediction", async () => {
	const { db, requests } = fixture(
		{
			games: [
				{
					...game,
					play_by_play: { plays: [{ eventId: 12, typeDescKey: "goal" }] },
				},
			],
			game_odds: [],
			predictions: [1, 2, 3, 4, 5].map((id) => ({
				id: String(id),
				predicted_at: game.game_date,
				prediction_stage: "in_game",
				event_id: 12,
				home_win_probability: 0.4,
				away_win_probability: 0.6,
				model_version: "v1",
			})),
		},
		2,
	);
	const linked = await loadGame(db, Number(game.id), signal);
	assert.equal(linked.date, "2026-12-07");
	assert.equal(linked.detail.trajectory[0].prediction.id, "5");
	const pages = requests.filter(({ table }) => table === "predictions");
	assert.deepEqual(
		pages.map(({ start }) => start),
		[0, 2, 4],
	);
	for (const page of pages) {
		assert.equal(page.headers.get("Prefer"), "count=exact");
		assert.equal(page.searchParams.get("order"), "predicted_at.asc,id.asc");
	}
});

test("the Eastern week spans year and DST boundaries and clamps month jumps", () => {
	assert.deepEqual(weekOf("2027-01-01"), [
		"2026-12-27",
		"2026-12-28",
		"2026-12-29",
		"2026-12-30",
		"2026-12-31",
		"2027-01-01",
		"2027-01-02",
	]);
	assert.equal(weekOf("2026-03-08")[6], "2026-03-14");
	assert.equal(weekOf("2026-11-07")[0], "2026-11-01");
	assert.equal(shiftMonth("2026-03-31", -1), "2026-02-28");
	assert.equal(shiftMonth("2024-01-31", 1), "2024-02-29");
	assert.equal(shiftMonth("2024-02-29", 12), "2025-02-28");
	assert.equal(scheduleLabel("2026-12-11"), "Fri, Dec 11");
	assert.equal(scheduleLabel("2026-12-11", false), "Dec 11");
});

test("visible and accessible matchup labels show live clocks and game results", () => {
	const summary = {
		start_time: game.game_date,
		away: { name: game.away_team, abbrev: "WSH", score: 4 },
		home: { name: game.home_team, abbrev: "VAN", score: 2 },
		clock: { timeRemaining: "01:35" },
	};
	for (const [status, period, period_type, shown] of [
		["scheduled", 1, "REG", "9:00 PM ET"],
		["live", 2, "REG", "Live · P2"],
		["crit", 4, "OT", "Live · OT"],
		["off", 3, "REG", "Final"],
		["final", 4, "OT", "Final / OT"],
		["final", 5, "OT", "Final / 2OT"],
		["final", 5, "SO", "Final / SO"],
		["postponed", 1, "REG", "Postponed"],
		["tentative", 1, "REG", "Tentative"],
	]) {
		const item = { ...summary, status, period, period_type };
		const card = matchup(item);
		const live = status === "live" || status === "crit";
		const held = ["postponed", "tentative"].includes(status);
		const scores = !held && status !== "scheduled";
		assert.equal(card.live, live);
		assert.equal(card.status, shown);
		assert.equal(card.clock, live ? "01:35" : held ? "9:00 PM ET" : undefined);
		assert.equal(card.scores, scores);
		const teams = scores
			? "Washington Capitals (WSH) 4 at Vancouver Canucks (VAN) 2"
			: "Washington Capitals (WSH) at Vancouver Canucks (VAN)";
		assert.equal(
			card.label,
			`${teams}, ${shown}${live ? ", 01:35" : held ? ", 9:00 PM ET" : ""}`,
		);
	}
});

function rpcFixture(...responses) {
	const calls = [];
	const db = createClient("https://fixture.test", "fixture", {
		auth: { persistSession: false },
		global: {
			async fetch(url, options) {
				calls.push({
					name: new URL(url).pathname.split("/").at(-1),
					body: JSON.parse(options.body),
				});
				const next = responses.shift();
				return next instanceof Response ? next : Response.json(next);
			},
		},
	});
	return { db, calls };
}

test("calendar reads use Eastern month keys and preserve unknown days across leap years", async () => {
	const days = monthOf("2028-02-15");
	assert.equal(days.length, 29);
	assert.equal(days.at(-1), "2028-02-29");
	assert.equal(monthOf("2027-02-28").length, 28);
	assert.equal(monthOf("2026-12-31")[0], "2026-12-01");
	const synced_at = "2028-02-01T02:00:00Z";
	const rows = [
		{ day: days[0], game_count: 0, synced_at },
		{ day: days[1], game_count: null, synced_at: null },
		{ day: days[4], game_count: 2, synced_at: null },
		{ day: days.at(-1), game_count: 1, synced_at },
	];
	const { db, calls } = rpcFixture([
		...rows,
		{ day: days[2], game_count: -1, synced_at },
		{ day: "2028-03-01", game_count: 4, synced_at },
		{ day: "2028-02-30", game_count: 0, synced_at },
	]);
	const result = await loadCalendar(db, days.at(-1), signal);
	assert.deepEqual(Object.values(result), rows);
	assert.deepEqual(calls, [
		{ name: "nhl_calendar", body: { p_month: "2028-02-01" } },
	]);
	assert.equal(gameCount(1), "1 game");
	assert.equal(gameCount(0), "0 games");
});

test("missing calendar migration backs off without scanning games or masking other errors", async () => {
	const { db, calls } = rpcFixture(
		Response.json({ code: "PGRST202" }, { status: 404 }),
		[game],
	);
	assert.equal(await loadCalendar(db, "2026-12-07", signal), null);
	assert.equal(await loadCalendar(db, "2027-01-03", signal), null);
	assert.equal((await loadSlate(db, "2026-12-07", signal)).length, 1);
	assert.deepEqual(
		calls.map((c) => c.name),
		["nhl_calendar", "nhl_schedule"],
	);
	const denied = rpcFixture(Response.json({ code: "42501" }, { status: 403 }));
	await assert.rejects(loadCalendar(denied.db, "2026-12-07", signal), {
		code: "42501",
	});
	await assert.rejects(loadCalendar(db, "2026-12-07", AbortSignal.abort()), {
		name: "AbortError",
	});
});

test("only a successful, covered zero and matching slate confirm an off day", () => {
	const row = {
		day: "2026-12-23",
		synced_at: new Date().toISOString(),
		game_count: 0,
	};
	assert.equal(scheduleStatus(0, row, false, false), "empty");
	assert.equal(scheduleStatus(0, row, true, false), "loading");
	assert.equal(scheduleStatus(0, row, false, true), "unavailable");
	assert.equal(scheduleStatus(0, undefined, false, false), "unavailable");
	for (const bad of [
		{ game_count: null },
		{ synced_at: null },
		{ synced_at: "invalid" },
	]) {
		assert.equal(
			scheduleStatus(0, { ...row, ...bad }, false, false),
			"unavailable",
		);
	}
	const busy = { ...row, game_count: 3 };
	assert.equal(scheduleStatus(0, busy, false, false), "partial");
	assert.equal(scheduleStatus(2, busy, false, false), "partial");
	assert.equal(scheduleStatus(4, busy, false, false), "partial");
	assert.equal(scheduleStatus(3, busy, false, false), "ready");
	assert.equal(scheduleStatus(3, busy, false, true), "stale");
	assert.equal(scheduleStatus(3, undefined, false, false), "partial");
});

test("the schedule distinguishes a known total from the number of cards returned", () => {
	assert.equal(scheduleSummary("partial", 2, 11), "2 of 11 games · ET");
	assert.equal(scheduleSummary("partial", 2, null), "2 listed · ET");
	assert.equal(scheduleSummary("unavailable", 0, 11), "11 games · ET");
	assert.equal(scheduleSummary("unavailable", 0, 0), "Unavailable");
	assert.equal(scheduleSummary("empty", 0, 0), "0 games · ET");
	assert.equal(scheduleSummary("stale", 0, 0), "Out of date");
});

test("calendar syncs expire after 36 hours and display Eastern timestamps", () => {
	const row = {
		day: "2026-12-23",
		synced_at: "2026-12-24T04:59:00Z",
		game_count: 0,
	};
	const limit = Date.parse(row.synced_at) + 36 * 3600000;
	assert.equal(calendarStatus(row, limit), "known");
	assert.equal(calendarStatus(row, limit + 1), "stale");
	assert.equal(syncLabel(row.synced_at), "Synced Dec 23, 2026, 11:59 PM ET");
});

test("historical coverage settles after the entire Eastern date, including the repeated hour", () => {
	const now = Date.parse("2027-07-01T12:00:00Z");
	for (const game_count of [0, 1]) {
		const day = { day: "2026-11-01", game_count };
		assert.equal(
			calendarStatus({ ...day, synced_at: "2026-11-02T04:59:59Z" }, now),
			"stale",
		);
		const confirmed = { ...day, synced_at: "2026-11-02T05:00:00Z" };
		assert.equal(calendarStatus(confirmed, now), "known");
		assert.equal(
			scheduleStatus(game_count, confirmed, false, false),
			game_count ? "ready" : "empty",
		);
	}
	const stored = { day: "2025-12-03", game_count: 1, synced_at: null };
	assert.equal(scheduleStatus(1, stored, false, false), "partial");
	assert.equal(
		scheduleStatus(0, { ...stored, game_count: null }, false, false),
		"unavailable",
	);
});

test("schedule excludes cancelled and unconfirmed rows while retaining held games", async () => {
	const rows = ["postponed", "tentative", "cancelled", "unconfirmed"].map(
		(status, i) => ({ ...game, status, id: String(i + 1) }),
	);
	for (const { db } of [rpcFixture(rows), fixture({ games: rows })]) {
		const slate = await loadSlate(db, "2026-12-07", signal);
		assert.deepEqual(
			slate.map((g) => g.status),
			["postponed", "tentative"],
		);
		assert.ok(slate.every((g) => !pollInterval(g, Date.parse(game.game_date))));
	}
});

test("compact schedule and gap queries use identical Eastern bounds and preserve missing neighbors", async () => {
	const { db, calls } = rpcFixture(
		[{ ...game, lastPeriod: { number: 5, periodType: "SO" } }],
		[{ game_date: "2026-03-02T03:00:00Z" }],
	);
	const [item] = await loadSlate(db, "2026-03-08", signal);
	assert.equal(item.period_type, "SO");
	const days = await loadNearbyDates(db, "2026-03-08", signal);
	assert.deepEqual(days, ["2026-03-01"]);
	assert.equal(sameGap(days, "2026-03-08", "2026-04-01"), true);
	assert.equal(sameGap(days, "2026-03-08", "2026-03-01"), false);
	assert.equal(sameGap(["2026-04-01"], "2026-03-08", "2026-04-02"), false);
	assert.equal(sameGap([], "2026-03-08", "2026-04-02"), true);
	const body = {
		p_start: "2026-03-08T05:00:00.000Z",
		p_end: "2026-03-09T03:59:59.999Z",
	};
	assert.deepEqual(calls, [
		{ name: "nhl_schedule", body },
		{ name: "nhl_nearby_dates", body },
	]);
});

const id = Number(game.id);
const delta = {
	game: { ...game, status: "live" },
	clock: { timeRemaining: "10:00" },
	history_revision: "h",
	prediction_revision: "p",
	odds_revision: "o",
};
const prediction = {
	id: "b",
	prediction_stage: "in_game",
	predicted_at: game.game_date,
	event_id: 12,
	home_win_probability: 0.4,
	away_win_probability: 0.6,
	model_version: "v1",
};
const full = {
	...delta,
	play_by_play: {
		clock: { timeRemaining: "11:00" },
		plays: [{ eventId: 12, typeDescKey: "goal" }],
	},
	odds: [
		{
			bookmaker: "Book",
			home_moneyline: 2,
			away_moneyline: 2,
			is_closing: true,
		},
	],
	predictions: [prediction],
	predictions_mode: "replace",
};

test("a rescheduled game follows its Eastern start until a played feed supplies the official date", async () => {
	const moved = {
		...game,
		game_date: "2026-12-17T00:00:00Z",
		status: "scheduled",
	};
	const feed = { gameDate: "2026-12-10", plays: [] };
	for (const { db } of [
		rpcFixture({ ...full, game: moved, play_by_play: feed }),
		fixture({
			games: [{ ...moved, play_by_play: feed }],
			predictions: [],
			game_odds: [],
		}),
	]) {
		assert.equal((await loadGame(db, id, signal)).date, "2026-12-16");
	}
	const played = rpcFixture({
		...full,
		game: { ...moved, status: "live" },
		play_by_play: { ...full.play_by_play, gameDate: "2026-12-15" },
	});
	assert.equal((await loadGame(played.db, id, signal)).date, "2026-12-15");
});

test("clock-only patches retain odds and predictions, then same-length corrections and late inserts reconcile", async () => {
	const { db, calls } = rpcFixture(
		full,
		{ ...delta, clock: { timeRemaining: "09:45" } },
		{
			...delta,
			history_revision: "h2",
			play_by_play: { plays: [{ eventId: 12, typeDescKey: "shot-on-goal" }] },
			prediction_revision: "p2",
			predictions_mode: "append",
			predictions: [
				prediction,
				{ ...prediction, id: "z", predicted_at: "2026-12-07T23:00:00Z" },
			],
		},
	);
	const first = await loadGame(db, id, signal);
	assert.equal(first.game.clock.timeRemaining, "10:00");
	const second = await loadGame(db, id, signal, first);
	assert.equal(second.game.clock.timeRemaining, "09:45");
	assert.equal(second.odds, first.odds);
	assert.equal(second.odds.bookmaker, "Book");
	assert.deepEqual(calls[1], {
		name: "nhl_game_snapshot",
		body: {
			p_game_id: game.id,
			p_history_revision: "h",
			p_prediction_revision: "p",
			p_odds_revision: "o",
		},
	});
	const third = await loadGame(db, id, signal, second);
	assert.equal(third.detail.trajectory[0].event_type, "SHOT-ON-GOAL");
	assert.equal(third.snapshot.predictions.length, 2);
	assert.equal(third.detail.trajectory[0].prediction.id, "b");
	assert.equal(first.detail.trajectory[0].event_type, "GOAL");
});

test("a partial final forces full reconciliation and explicit final refresh finds late corrections", async () => {
	const { db, calls } = rpcFixture(
		full,
		{ ...delta, game },
		{ ...full, game, predictions: [], prediction_revision: "p2" },
		{ ...full, game, odds: [], odds_revision: "o2" },
	);
	const first = await loadGame(db, id, signal);
	const final = await loadGame(db, id, signal, first);
	assert.equal(final.snapshot.predictions.length, 0);
	assert.equal(calls[2].body.p_history_revision, null);
	const refreshed = await loadGame(db, id, signal, final);
	assert.equal(refreshed.odds, null);
	assert.equal(calls[3].body.p_prediction_revision, null);
});

test("cancelled or rejected patches cannot advance a revision or leak into another game", async () => {
	const { db, calls } = rpcFixture(
		full,
		Response.json({ code: "42501" }, { status: 403 }),
		{ ...delta, history_revision: "broken" },
		full,
		null,
	);
	const first = await loadGame(db, id, signal);
	await assert.rejects(loadGame(db, id, AbortSignal.abort(), first), {
		name: "AbortError",
	});
	await assert.rejects(loadGame(db, id, signal, first), { code: "42501" });
	const recovered = await loadGame(db, id, signal, first);
	assert.equal(calls[2].body.p_history_revision, "h");
	assert.equal(calls[3].body.p_history_revision, null);
	assert.equal(recovered.snapshot.history_revision, "h");
	assert.equal(await loadGame(db, id + 1, signal, recovered), null);
	assert.equal(calls[4].body.p_history_revision, null);
});

const oldClose = {
	id: 1,
	bookmaker: "Book",
	is_closing: true,
	captured_at: "2026-12-01T23:50:00Z",
	home_moneyline: 1.9,
	away_moneyline: 2.1,
};
const newOpen = {
	...oldClose,
	id: 2,
	is_closing: false,
	captured_at: "2026-12-15T00:30:00Z", // Dec 14 Eastern
};
function modelFor(line) {
	return {
		...prediction,
		id: String(line.id),
		event_id: null,
		prediction_stage: line.is_closing ? "closing" : "pregame",
		prediction_source: "live",
		predicted_at: line.captured_at,
		odds_id: line.id,
	};
}

test("a moved game keeps the new opening model and line on live deltas, final reconciliation and legacy reads", async () => {
	const moved = { ...game, game_date: "2026-12-15T02:00:00Z" };
	const event = {
		...prediction,
		event_count: 1,
		predicted_at: "2026-12-15T05:01:00Z",
	};
	const feed = {
		gameDate: "2026-12-14",
		plays: [
			{ eventId: 11, typeDescKey: "period-start" },
			{ eventId: 12, typeDescKey: "goal" },
		],
	};
	const scheduled = {
		...full,
		game: { ...moved, status: "scheduled" },
		play_by_play: null,
		predictions: [modelFor(oldClose), modelFor(newOpen)],
		odds: [oldClose, newOpen],
	};
	const live = {
		...delta,
		game: { ...moved, status: "live" },
		play_by_play: feed,
		history_revision: "h2",
		prediction_revision: "p2",
		predictions_mode: "append",
		predictions: [event],
	};
	const final = {
		...scheduled,
		game: moved,
		play_by_play: feed,
		predictions: [...scheduled.predictions, event],
	};
	const { db } = rpcFixture(scheduled, live, { ...delta, game: moved }, final);
	const before = await loadGame(db, id, signal);
	const playing = await loadGame(db, id, signal, before);
	const after = await loadGame(db, id, signal, playing);
	const legacy = fixture({
		games: [{ ...moved, play_by_play: feed }],
		predictions: final.predictions,
		game_odds: final.odds,
	});
	for (const result of [
		playing,
		after,
		await loadGame(legacy.db, id, signal),
	]) {
		assert.deepEqual(result.odds, newOpen);
		assert.deepEqual(result.detail.pregame, modelFor(newOpen));
		assert.equal(
			comparisonModel(result.detail, result.odds),
			result.detail.pregame,
		);
		assert.equal(result.detail.closing, null);
		assert.equal(result.detail.trajectory[0].alignment, "pregame");
		assert.equal(result.detail.trajectory[1].alignment, "event_id");
		assert.equal(result.detail.trajectory[1].prediction.id, event.id);
	}
	assert.deepEqual(playing.snapshot.odds, [oldClose, newOpen]);
	assert.equal(playing.snapshot.predictions.length, 3);
});

test("one current pregame resource displaces both old stages, even when the official day differs from the start", async () => {
	const played = {
		...full,
		game: { ...game, game_date: "2026-12-15T05:30:00Z" },
		play_by_play: { ...full.play_by_play, gameDate: "2026-12-14" },
	};
	const stale = [
		modelFor(oldClose),
		{ ...modelFor(oldClose), id: "stale", prediction_stage: "pregame" },
	];
	const read = (predictions, odds) =>
		loadGame(rpcFixture({ ...played, predictions, odds }).db, id, signal);
	const lineOnly = await read(stale, [oldClose, newOpen]);
	assert.deepEqual(lineOnly.odds, newOpen);
	assert.equal(lineOnly.detail.pregame, null);
	assert.equal(lineOnly.detail.closing, null);
	const modelOnly = await read([...stale, modelFor(newOpen)], [oldClose]);
	assert.equal(modelOnly.odds, null);
	assert.equal(modelOnly.detail.closing, null);
	assert.deepEqual(modelOnly.detail.pregame, modelFor(newOpen));
	const historical = await read(
		[...stale, { ...prediction, predicted_at: newOpen.captured_at }],
		[oldClose, { ...newOpen, is_placeholder: true }],
	);
	assert.deepEqual(historical.odds, oldClose);
	assert.deepEqual(historical.detail.closing, modelFor(oldClose));
	assert.equal(historical.detail.pregame.id, "stale");
});

test("played comparisons match stage and quote ID, then prefer a complete closing pair", async () => {
	const close = {
		...newOpen,
		id: 3,
		is_closing: true,
		captured_at: "2026-12-15T01:55:00Z",
	};
	const later = { ...close, id: 4, captured_at: "2026-12-15T01:59:00Z" };
	const played = {
		...full,
		game: { ...game, game_date: "2026-12-15T02:00:00Z" },
		predictions: [modelFor(newOpen), modelFor(close)],
	};
	const { db } = rpcFixture(
		{ ...played, odds: [later, newOpen] },
		{ ...played, odds: [later, newOpen, close] },
		{ ...played, odds: [later] },
	);
	const opening = await loadGame(db, id, signal);
	assert.deepEqual(opening.odds, newOpen);
	assert.deepEqual(
		comparisonModel(opening.detail, opening.odds),
		modelFor(newOpen),
	);
	const closing = await loadGame(db, id, signal);
	assert.deepEqual(closing.odds, close);
	assert.deepEqual(
		comparisonModel(closing.detail, closing.odds),
		modelFor(close),
	);
	const unmatched = await loadGame(db, id, signal);
	assert.deepEqual(unmatched.odds, later);
	assert.equal(comparisonModel(unmatched.detail, unmatched.odds), null);
});

test("a held listing prefers the revised schedule over a cached empty feed and hides odds", async () => {
	const fields = {
		homeTeam: { id: 23, abbrev: "VAN" },
		awayTeam: { id: 15, abbrev: "WSH" },
		venue: { default: "New arena" },
	};
	const oldFeed = {
		homeTeam: { id: 1, abbrev: "NJD" },
		awayTeam: { id: 6, abbrev: "BOS" },
		venue: { default: "Old arena" },
		plays: [],
	};
	const held = (status) => ({
		...delta,
		game: { ...game, status, schedule_fields: fields },
	});
	const { db } = rpcFixture(
		{ ...full, ...held("postponed"), play_by_play: oldFeed, odds: [oldClose] },
		held("tentative"),
		{
			...held("live"),
			history_revision: "h2",
			play_by_play: { ...oldFeed, plays: full.play_by_play.plays },
		},
	);
	const postponed = await loadGame(db, id, signal);
	const tentative = await loadGame(db, id, signal, postponed);
	for (const item of [postponed, tentative]) {
		assert.equal(item.game.venue, "New arena");
		assert.equal(item.game.home.id, 23);
		assert.equal(item.game.home.abbrev, "VAN");
		assert.equal(item.game.away.id, 15);
		assert.equal(item.game.away.abbrev, "WSH");
		assert.equal(item.odds, null);
		assert.deepEqual(item.snapshot.play_by_play, oldFeed);
	}
	const played = await loadGame(db, id, signal, tentative);
	assert.equal(played.game.venue, "Old arena");
	assert.equal(played.game.home.abbrev, "NJD");
	assert.equal(played.game.away.id, 6);
});
