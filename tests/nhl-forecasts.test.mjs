import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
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
	comparisonStart,
	dailyForecasts,
	forecastModels,
	forecastPlot,
	forecastWindow,
	matchesStart,
	forecastDelay,
	overdueForecast,
	gameDayEstimate,
	hasFullWindow,
	rollingWins,
} = await import("../src/features/nhl/utils/forecasts.ts");
const { recordedTime } = await import("../src/features/nhl/utils/dates.ts");
const { performancePath } = await import("../src/features/nhl/utils/links.ts");
const { knownVersion } = await import(
	"../src/features/nhl/utils/predictions.ts"
);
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

test("lines and comparisons never cross to another or an unrecorded model", () => {
	const by = (day, model_version) => ({ ...row(day), model_version });
	const rows = dailyForecasts(
		[
			by(1, "a"),
			by(2, "a"),
			by(3, "b"),
			by(4, "b"),
			by(5, null),
			by(6, " "),
			by(7, "unknown"),
			by(8, "b"),
			by(9, "a"),
			by(11, "a"),
		],
		id,
	);
	assert.equal(rows.length, 10, "a missing version keeps its forecast");
	const { points, segments } = forecastPlot(rows);
	assert.deepEqual(
		segments.map((s) => s.length),
		[2, 2, 1, 1, 1, 1, 1, 1],
	);
	// Only two recorded, different versions are called a change.
	assert.deepEqual(
		points.flatMap((p, i) => (p.changed ? [i] : [])),
		[2, 8],
	);
	assert.equal(points[9].gap && !points[9].split, true);
	assert.deepEqual(
		rows.map((_, i) => comparisonStart(rows, i)),
		[0, 0, 2, 2, null, null, null, 7, 8, 8],
	);
	// A version that returns is a new run with its old mark.
	const { runs, versions } = forecastModels(rows);
	assert.deepEqual(versions, ["a", "b"]);
	assert.deepEqual(
		runs.map((r) => [r.version, r.shape, r.first.slice(-2), r.last.slice(-2)]),
		[
			["a", 0, "01", "02"],
			["b", 1, "03", "04"],
			[null, null, "05", "07"],
			["b", 1, "08", "08"],
			["a", 0, "09", "11"],
		],
	);
	// The range on show sets the baseline, not a forecast outside it.
	const week = forecastWindow(rows, false);
	assert.equal(comparisonStart(week, week.length - 1), week.length - 2);
});

test("a new start breaks the line and the comparison without naming a new model", () => {
	const at = (day, scheduled_start, model_version = "a") => ({
		...row(day),
		scheduled_start,
		model_version,
	});
	const rows = dailyForecasts(
		[
			// The same instant, written with three offsets.
			at(1, "2026-12-08T02:00:00Z"),
			at(2, "2026-12-08T02:00:00+00:00"),
			at(3, "2026-12-07T21:00:00-05:00"),
			// Rescheduled by a day, then back by a different model.
			at(4, "2026-12-09T02:00:00Z"),
			at(5, "2026-12-08T21:00:00-05:00"),
			at(6, "2026-12-08T02:00:00Z", "b"),
			at(7, "2026-12-08T02:00:00Z", "b"),
		],
		id,
	);
	const { points, segments } = forecastPlot(rows);
	assert.deepEqual(
		segments.map((s) => s.length),
		[3, 2, 2],
	);
	const where = (key) => points.flatMap((p, i) => (p[key] ? [i] : []));
	assert.deepEqual(where("moved"), [3, 5]);
	assert.deepEqual(where("changed"), [5]);
	assert.deepEqual(where("split"), [5]);
	assert.deepEqual(where("gap"), []);
	assert.deepEqual(
		rows.map((_, i) => comparisonStart(rows, i)),
		[0, 0, 0, 3, 3, 5, 5],
	);
	// The model is one run through its reschedule.
	assert.deepEqual(
		forecastModels(rows).runs.map((r) => [r.version, r.last.slice(-2)]),
		[
			["a", "05"],
			["b", "07"],
		],
	);
});

test("a forecast's time has a date and zone, and its link the exact version", () => {
	const shown = (at) => recordedTime(at)?.text.replace(/\s/g, " ");
	assert.equal(shown("2026-12-08T10:36:12Z"), "Dec 8, 2026, 5:36 AM ET");
	assert.equal(shown("2026-10-08T10:36:12+00:00"), "Oct 8, 2026, 6:36 AM ET");
	assert.equal(shown("2026-12-08T03:30:00Z"), "Dec 7, 2026, 10:30 PM ET");
	assert.equal(recordedTime(null), null);
	assert.equal(recordedTime("soon"), null);
	const version = "v1.0.0+form1";
	assert.equal(knownVersion({ model_version: version }), version);
	for (const model_version of [null, undefined, "", " ", "Unknown", "legacy"])
		assert.equal(knownVersion({ model_version }), null);
	const daily = new URL(performancePath(version), "https://fixture.test");
	assert.equal(daily.searchParams.get("version"), version);
	assert.equal(daily.searchParams.get("forecast_version"), version);
	assert.equal(daily.hash, "#before-puck-drop");
	const closing = new URL(
		performancePath(version, "closing"),
		"https://fixture.test",
	);
	assert.equal(closing.searchParams.get("checkpoint"), "closing");
	assert.equal(closing.hash, "");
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
				MemoryRouter,
				null,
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
	// The newest forecast's old start is a warning, once, above the chart.
	const [above, below] = render([moved]).split("Daily forecast</h2>");
	assert.match(above, /The Dec 1 forecast used a different start time/);
	assert.doesNotMatch(below, /different start time/);

	// The headline and the daily forecast can come from different models, so
	// each names its own time, version and report.
	const text = (html) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
	const morning = {
		...moved,
		forecast_date: "2026-12-14",
		predicted_at: "2026-12-14T12:00:00Z",
		scheduled_start: game.start_time,
		model_version: "v1+form1",
	};
	const tracker = {
		...old,
		predicted_at: "2026-12-14T15:30:00Z",
		model_version: "v1+form1stale",
	};
	const both = render([morning], tracker);
	assert.match(
		text(both),
		/Estimate generated Dec 14, 2026, 10:30 AM ET ?Model v1\+form1stale/,
	);
	assert.match(
		both.replace(/<(?!\/code)[^>]+>/g, "").replace(/\s+/g, " "),
		/Forecast generated Dec 14, 2026, 7:00 AM ET ?Model v1\+form1</,
	);
	assert.match(
		both,
		/href="[^"]*version=v1%2Bform1stale[^"]*checkpoint=pregame"/,
	);
	assert.match(
		both,
		/href="[^"]*forecast_version=v1%2Bform1#before-puck-drop"/,
	);
	// The tracker's link stays when it is the only forecast.
	assert.match(render([], tracker), /checkpoint=pregame"/);
	// A row with no version has nothing to link to.
	const bare = render([{ ...morning, model_version: null }], null);
	assert.match(text(bare), /Model version not recorded/);
	assert.match(text(bare), /No track record without a model version/);
	assert.doesNotMatch(bare, /live-nhl\/performance/);
});

test("a schedule delta reranks odds by Eastern day through the final result", async () => {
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
	assert.deepEqual(final.odds, opening);
});
