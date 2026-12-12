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
const { loadGameDates, loadSlate, loadGame } = await import(
	"../src/features/nhl/api/games.ts"
);
const { matchup } = await import("../src/features/nhl/utils/matchup.ts");
const {
	pollInterval,
	dateLabel,
	nearbyDays,
	scheduleLabel,
	weekOf,
	shiftMonth,
} = await import("../src/features/nhl/utils/dates.ts");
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

test("pregame polling approaches puck drop, follows late starts and stops at final", () => {
	const scheduled = { status: "scheduled", start_time: game.game_date };
	const start = Date.parse(game.game_date);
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

test("visible and accessible matchup labels mask every result, period and clock", () => {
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
		["postponed", 1, "REG", "postponed"],
	]) {
		const item = { ...summary, status, period, period_type };
		const open = matchup(item, false);
		assert.equal(open.status, shown);
		assert.equal(open.clock, open.live ? "01:35" : undefined);
		assert.equal(open.scores, !["scheduled", "postponed"].includes(status));
		if (open.scores)
			assert.match(open.label, /\(WSH\) 4 at Vancouver Canucks \(VAN\) 2/);
		if (status === "postponed") {
			assert.deepEqual(matchup(item, true), open);
			continue;
		}
		assert.deepEqual(matchup(item, true), {
			scores: false,
			live: false,
			status: "9:00 PM ET",
			clock: undefined,
			label: "Washington Capitals (WSH) at Vancouver Canucks (VAN), 9:00 PM ET",
		});
	}
});
