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
const { loadForecasts } = await import("../src/features/nhl/api/games.ts");
const { dailyForecasts, forecastPlot, forecastWindow, matchesStart } =
	await import("../src/features/nhl/utils/forecasts.ts");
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
