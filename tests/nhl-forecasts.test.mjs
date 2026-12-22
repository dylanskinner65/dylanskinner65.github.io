import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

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
const { loadForecasts, loadGame } = await import(
	"../src/features/nhl/api/games.ts"
);
const {
	dailyForecasts,
	forecastPlot,
	forecastWindow,
	matchesStart,
	forecastDelay,
	overdueForecast,
	gameDayEstimate,
	hasFullWindow,
	rollingWins,
} = await import("../src/features/nhl/utils/forecasts.ts");
hook.deregister();

const id = 2026020485;
const signal = new AbortController().signal;
function row(day, away = 0.55) {
	const date = `2026-11-${String(day).padStart(2, "0")}`;
	return {
		game_id: String(id),
		forecast_date: date,
		predicted_at: `${date}T15:00:00Z`,
		scheduled_start: "2026-12-08T02:00:00Z",
		model_version: "v1",
		home_win_probability: 1 - away,
		away_win_probability: away,
		feature_snapshot: null,
	};
}

function client(fetch) {
	return createClient("https://fixture.test", "fixture", {
		auth: { persistSession: false },
		global: { fetch },
	});
}

test("history requests exactly one game and ignores invalid or unrelated observations", async () => {
	const calls = [];
	const db = client(async (url, options) => {
		calls.push([new URL(url).pathname, JSON.parse(options.body)]);
		return Response.json([
			row(3),
			row(2, 0),
			row(1, 1),
			row(31),
			row(4, 1.1),
			{ ...row(5), home_win_probability: 0.1 },
			{ ...row(6), game_id: String(id + 1) },
			{ ...row(7), model_version: "placeholder" },
			{ ...row(8), predicted_at: null },
			{ ...row(9), predicted_at: row(9).scheduled_start },
		]);
	});
	assert.deepEqual(await loadForecasts(db, id, signal), [
		row(1, 1),
		row(2, 0),
		row(3),
	]);
	assert.deepEqual(calls, [
		["/rest/v1/rpc/nhl_forecasts", { p_game_id: String(id) }],
	]);
});

test("a missing migration is cached briefly without probing raw tables or swallowing outages", async () => {
	let calls = 0;
	const db = client(async () => {
		calls++;
		return Response.json({ code: "PGRST202" }, { status: 404 });
	});
	assert.equal(await loadForecasts(db, id, signal), null);
	assert.equal(await loadForecasts(db, id + 1, signal), null);
	assert.equal(calls, 1);
	const fail = client(async () =>
		Response.json({ code: "42501" }, { status: 403 }),
	);
	await assert.rejects(loadForecasts(fail, id, signal), { code: "42501" });
	await assert.rejects(loadForecasts(db, id, AbortSignal.abort()), {
		name: "AbortError",
	});
	assert.deepEqual(
		await loadForecasts(
			client(async () => Response.json([])),
			id,
			signal,
		),
		[],
	);
});

test("the week is seven calendar days ending on the newest observation, with gaps and no interpolation", () => {
	const newest = { ...row(4, 0.9), predicted_at: "2026-11-04T19:00:00Z" };
	const rows = dailyForecasts(
		[row(1), row(2), row(3), row(4), newest, row(8)],
		id,
	);
	const week = forecastWindow(rows, false);
	assert.deepEqual(week, [row(2), row(3), newest, row(8)]);
	assert.equal(forecastWindow(rows, true), rows);
	const { points, segments, ticks } = forecastPlot(week);
	assert.deepEqual(
		points.map((p) => Math.round(p.x)),
		[0, 17, 33, 100],
	);
	assert.deepEqual(
		segments.map((s) => s.length),
		[3, 1],
	);
	assert.deepEqual(
		ticks.map((t) => t.value),
		[100, 50, 40],
	);
});

test("one point stays one point, and a stale prior week can still be expanded", () => {
	assert.deepEqual(forecastWindow([], false), []);
	const rows = [row(1), row(10)];
	const week = forecastWindow(rows, false);
	assert.deepEqual(week, [row(10)]);
	const { points, segments } = forecastPlot(week);
	assert.equal(points.length, 1);
	assert.equal(segments[0].length, 1);
	assert.ok(Number.isFinite(points[0].x));
	assert.deepEqual(forecastWindow(rows, true), rows);
});

test("a reschedule preserves historical starts and accepts equivalent timestamps with offsets", () => {
	const snapshot = {
		as_of: "2026-11-02",
		wins: 5,
		losses: 2,
		ot_losses: 1,
		last_five: ["W", "L", "L", "W", "W"],
		rolling_win_pct: 0.625,
		rolling_goal_diff: 1,
	};
	const older = {
		...row(3),
		feature_snapshot: { home: snapshot, away: snapshot },
	};
	const current = { ...row(4), scheduled_start: "2026-12-09T02:00:00+00:00" };
	const history = dailyForecasts([current, older], id);
	assert.equal(matchesStart(history[0], "2026-12-08T21:00:00-05:00"), false);
	assert.equal(matchesStart(history[1], "2026-12-08T21:00:00-05:00"), true);
	assert.deepEqual(history[0].feature_snapshot.away, snapshot);
});

test("pregame metadata travels on full and delta snapshots independently of the play feed", async () => {
	const fields = {
		homeTeam: { id: 23, abbrev: "VAN", logo: "canucks.svg" },
		awayTeam: { id: 15, abbrev: "WSH", darkLogo: "caps.svg" },
		venue: { default: "Rogers Arena" },
	};
	const game = {
		id: String(id),
		game_date: "2026-12-08T02:00:00Z",
		status: "scheduled",
		home_team: "Vancouver Canucks",
		away_team: "Washington Capitals",
		schedule_fields: fields,
	};
	const base = {
		game,
		clock: null,
		history_revision: "h",
		prediction_revision: "p",
		odds_revision: "o",
	};
	const full = {
		...base,
		play_by_play: null,
		predictions_mode: "replace",
		predictions: [],
		odds: [],
	};
	const replies = [
		full,
		{
			...base,
			game: {
				...game,
				schedule_fields: {
					...fields,
					venue: { default: "New arena" },
					homeTeam: { id: 23, abbrev: "VAN", logo: "updated.svg" },
				},
			},
		},
		{
			...full,
			play_by_play: {
				plays: [],
				gameDate: "2026-12-06",
				venue: { default: "Old arena" },
				homeTeam: { id: 100 },
			},
		},
		{
			...full,
			game: { ...game, status: "live" },
			play_by_play: {
				homeTeam: { id: 23, logo: "live.svg" },
				venue: { default: "Live arena" },
			},
		},
		{
			...full,
			game: { ...game, schedule_fields: null },
			play_by_play: { venue: { default: "Legacy arena" } },
		},
	];
	const db = client(async () => Response.json(replies.shift()));
	const first = await loadGame(db, id, signal);
	assert.equal(first.game.venue, "Rogers Arena");
	assert.equal(first.game.home.id, 23);
	assert.equal(first.game.away.darkLogo, "caps.svg");
	const next = await loadGame(db, id, signal, first);
	assert.equal(next.game.venue, "New arena");
	assert.equal(next.game.home.logo, "updated.svg");
	assert.equal(next.snapshot.play_by_play, null);
	const moved = await loadGame(db, id, signal, next);
	assert.equal(moved.date, "2026-12-07");
	assert.equal(moved.game.venue, "Rogers Arena");
	assert.equal(moved.game.home.id, 23);
	const live = await loadGame(db, id, signal, moved);
	assert.equal(live.game.home.logo, "live.svg");
	assert.equal(live.game.away.id, 15);
	assert.equal(live.game.venue, "Live arena");
	assert.equal((await loadGame(db, id, signal)).game.venue, "Legacy arena");
});

test("early-season rolling percentages are independent of this season’s record and empty last five", () => {
	for (let count = 0; count < 10; count++) {
		const form = {
			wins: 0,
			losses: count,
			ot_losses: 0,
			last_five: Array(Math.min(5, count)).fill("L"),
			rolling_win_pct: 0.625,
			rolling_goal_diff: 1,
		};
		const saved = dailyForecasts(
			[{ ...row(1), feature_snapshot: { home: form, away: form } }],
			id,
		)[0].feature_snapshot.home;
		assert.equal(hasFullWindow(saved), false);
		assert.equal(rollingWins(saved, false), "62.5%");
		assert.deepEqual(saved.last_five, form.last_five);
	}
	const full = { wins: 5, losses: 4, ot_losses: 1, rolling_win_pct: 0.5 };
	assert.equal(hasFullWindow(full), true);
	assert.equal(rollingWins(full, true), "5");
	assert.equal(rollingWins({ ...full, rolling_win_pct: null }, false), "—");
});

test("stale daily history never masks a newer game-day estimate or closing line", () => {
	const start = "2026-11-04T01:00:00Z";
	const latest = { ...row(3), scheduled_start: start };
	const pregame = {
		prediction_stage: "pregame",
		predicted_at: "2026-11-03T18:00:00Z",
	};
	const closing = {
		prediction_stage: "closing",
		predicted_at: "2026-11-04T00:56:00Z",
		prediction_source: "live",
	};
	assert.equal(gameDayEstimate({ pregame }, start, latest), pregame);
	assert.equal(gameDayEstimate({ pregame, closing }, start, row(3)), closing);
	assert.equal(gameDayEstimate({ pregame, closing }, start, row(2)), closing);
	assert.equal(
		gameDayEstimate({ pregame }, start, {
			...latest,
			predicted_at: "2026-11-03T19:00:00Z",
		}),
		undefined,
	);
	assert.equal(
		gameDayEstimate(
			{ pregame: { ...pregame, predicted_at: start } },
			start,
			latest,
		),
		undefined,
	);
});

test("a published forecast waits for the next Eastern morning, including across DST", () => {
	const hour = 3_600_000;
	assert.equal(
		forecastDelay("2026-03-07", Date.parse("2026-03-07T17:00:00Z")),
		17 * hour,
	);
	assert.equal(
		forecastDelay("2026-10-31", Date.parse("2026-10-31T16:00:00Z")),
		19 * hour,
	);
	assert.equal(
		forecastDelay(undefined, Date.parse("2026-12-14T10:00:00Z")),
		hour,
	);
	assert.equal(
		forecastDelay(undefined, Date.parse("2026-12-14T12:00:00Z")),
		hour / 2,
	);
	assert.equal(
		forecastDelay(undefined, Date.parse("2026-12-14T15:00:00Z")),
		20 * hour,
	);
	assert.equal(
		overdueForecast("2026-12-13", Date.parse("2026-12-14T14:59:00Z")),
		false,
	);
	assert.equal(
		overdueForecast("2026-12-13", Date.parse("2026-12-14T15:00:00Z")),
		true,
	);
});

test("a postponed game's old estimates cannot reappear in the headline or market comparison", async (t) => {
	const vite = await createServer({
		server: { middlewareMode: true, hmr: false, watch: null },
	});
	t.after(() => vite.close());
	const { Pregame } = await vite.ssrLoadModule(
		"/src/features/nhl/components/pregame.tsx",
	);
	const { ThemeProvider } = await vite.ssrLoadModule(
		"/src/components/theme-provider.tsx",
	);
	t.mock.timers.enable({
		apis: ["Date"],
		now: Date.parse("2026-12-14T16:00:00Z"),
	});
	const game = {
		start_time: "2026-12-15T00:00:00Z",
		away: { abbrev: "BUF", name: "Buffalo Sabres" },
		home: { abbrev: "OTT", name: "Ottawa Senators" },
	};
	const old = {
		prediction_stage: "pregame",
		prediction_source: "live",
		predicted_at: "2026-12-01T18:00:00Z",
		away_win_probability: 0.7,
		home_win_probability: 0.3,
	};
	const closing = { ...old, prediction_stage: "closing" };
	function render(data, pregame = old, odds = null) {
		return renderToStaticMarkup(
			createElement(
				ThemeProvider,
				null,
				createElement(Pregame, {
					day: "2026-12-14",
					game,
					detail: { pregame, closing },
					odds,
					forecasts: { data },
				}),
			),
		);
	}
	const moved = {
		...row(1),
		forecast_date: "2026-12-01",
		predicted_at: "2026-12-01T12:00:00Z",
		scheduled_start: "2026-12-02T00:00:00Z",
	};
	for (const data of [null, [], [moved]]) {
		assert.doesNotMatch(render(data), /70\.0%|30\.0%/);
		assert.doesNotMatch(
			render(data, old, {
				is_closing: true,
				away_moneyline: 2,
				home_moneyline: 2,
			}),
			/70\.0%|30\.0%/,
		);
		assert.match(
			render(data, { ...old, predicted_at: "2026-12-14T05:00:00Z" }),
			/70\.0%/,
		);
	}
	assert.match(render([moved]), /Dec 1 forecast/);
});

test("a schedule delta reranks odds by Eastern day without changing the final archive", async () => {
	const game = {
		id: String(id),
		game_date: "2026-12-02T00:00:00Z",
		status: "scheduled",
		home_team: "Vancouver Canucks",
		away_team: "Washington Capitals",
	};
	const base = {
		game,
		clock: null,
		history_revision: "h",
		prediction_revision: "p",
		odds_revision: "o",
	};
	const closing = {
		id: 1,
		bookmaker: "Book",
		is_placeholder: false,
		is_closing: true,
		away_moneyline: 2.1,
		home_moneyline: 1.9,
		captured_at: "2026-12-01T23:55:00Z",
	};
	const opening = {
		...closing,
		id: 2,
		is_closing: false,
		captured_at: "2026-12-14T05:00:00Z",
	};
	const moved = { ...game, game_date: "2026-12-15T00:00:00Z" };
	const full = {
		...base,
		play_by_play: null,
		predictions_mode: "replace",
		predictions: [],
		odds: [
			closing,
			{ ...closing, captured_at: null },
			{ ...closing, captured_at: "invalid" },
			{ ...closing, captured_at: "2026-12-14T04:59:59Z" },
		],
	};
	const replies = [
		full,
		{ ...base, game: moved },
		{ ...base, game: moved, odds_revision: "o2", odds: [opening, closing] },
		{ ...full, game: { ...moved, status: "final" }, odds: [opening, closing] },
	];
	const db = client(async () => Response.json(replies.shift()));
	const first = await loadGame(db, id, signal);
	assert.deepEqual(first.odds, closing);
	const second = await loadGame(db, id, signal, first);
	assert.equal(second.odds, null);
	const third = await loadGame(db, id, signal, second);
	assert.deepEqual(third.odds, opening);
	const final = await loadGame(db, id, signal, third);
	assert.deepEqual(final.odds, closing);
});
