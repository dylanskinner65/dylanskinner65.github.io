import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import ts from "typescript";

const source = readFileSync(
	new URL("../src/features/nhl/performance/results.ts", import.meta.url),
	"utf8",
);
const { outputText } = ts.transpileModule(source, {
	compilerOptions: {
		module: ts.ModuleKind.ESNext,
		target: ts.ScriptTarget.ES2022,
	},
});
const {
	checkpoints,
	loadForecasts,
	selectForecasts,
	limited,
	loadPerformance,
	monthLabel,
	percent,
	selectResults,
} = await import(
	`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

function row(month, checkpoint = "pregame", model_version = "v1.10") {
	const scores = {
		n: 1,
		accuracy: 1,
		accuracy_low: 0.207,
		accuracy_high: 1,
		brier: 0.16,
		log_loss: 0.511,
	};
	return {
		month,
		checkpoint,
		model_version,
		updated_at: "2026-02-28T12:00:00Z",
		model: scores,
		baseline: scores,
		paired_model: null,
		bookmaker: null,
		calibration: [
			{ bin: 6, n: 1, predicted: 0.6, observed: 1, low: 0.207, high: 1 },
		],
	};
}
const pooled = row("all");
const earlier = row("2025-12");
const later = row("2026-02");
const closing = row("all", "closing");
const previous = row("all", "late_5", "v1.9");
const rows = [
	previous,
	closing,
	later,
	pooled,
	earlier,
	row("2026-02", "closing"),
];
const select = (search = "") =>
	selectResults(rows, new URLSearchParams(search));

test("defaults to the highest numbered version and its first available checkpoint", () => {
	assert.deepEqual(
		checkpoints.map((c) => c.id),
		["pregame", "closing", "intermission_1", "intermission_2", "late_5"],
	);
	assert.deepEqual(select().versions, ["v1.10", "v1.9"]);
	assert.equal(select().selected, pooled);
	assert.equal(select("version=v1.9").selected, previous);
});

test("monthly results keep their own sample, exclude pooled rows, and sort by UTC month", () => {
	const result = select("month=2026-02");
	assert.equal(result.selected, later);
	assert.deepEqual(result.trend, [earlier, later]);
	assert.deepEqual(result.months, ["2026-02", "2025-12"]);
	assert.equal(monthLabel("2025-12"), "Dec 2025");
	assert.equal(monthLabel("all"), "All months");
	assert.deepEqual(select("checkpoint=closing").trend, [rows.at(-1)]);
});

test("missing checkpoints or months never borrow another sample", () => {
	const december = select("month=2025-12&checkpoint=closing");
	assert.deepEqual([...december.available], ["pregame"]);
	assert.equal(december.firstAvailable.id, "pregame");
	for (const search of [
		"checkpoint=intermission_1",
		"month=2025-12&checkpoint=closing",
		"version=v1.9&checkpoint=pregame",
	]) {
		const result = select(search);
		assert.equal(result.selected, undefined);
		assert.equal(result.invalid, false);
		assert.ok(result.firstAvailable);
	}
	for (const search of ["version=v1.8", "month=2026-13", "checkpoint=bad"]) {
		assert.equal(select(search).invalid, true);
	}
});

test("fractional rates and the limited sample boundary", () => {
	assert.equal(percent(0), "0.0%");
	assert.equal(percent(0.207), "20.7%");
	assert.equal(percent(1), "100.0%");
	assert.equal(limited(29), true);
	assert.equal(limited(30), false);
});

function query(fetch, load = loadPerformance) {
	const client = createClient("https://fixture.invalid", "mock-only", {
		global: { fetch },
		auth: { persistSession: false },
	});
	return load(client, new AbortController().signal);
}

test("reads ordered summary pages until the total is reached even with a lower server cap", async () => {
	const offsets = [];
	const result = await query(async (input) => {
		const { pathname, searchParams } = new URL(input);
		assert.equal(pathname, "/rest/v1/prediction_performance");
		assert.equal(searchParams.get("select"), "*");
		assert.equal(
			searchParams.get("order"),
			"model_version.asc,checkpoint.asc,month.asc",
		);
		const start = Number(searchParams.get("offset"));
		offsets.push(start);
		return Response.json(rows.slice(start, start + 2), {
			headers: { "content-range": `${start}-${start + 1}/${rows.length}` },
		});
	});
	assert.deepEqual(offsets, [0, 2, 4]);
	assert.deepEqual(result, rows);
});

test("a successful empty refresh is distinct from missing deployment and incomplete reads", async () => {
	assert.deepEqual(await query(async () => Response.json([])), []);
	await assert.rejects(
		query(async () =>
			Response.json(
				{ code: "PGRST205", message: "Missing table" },
				{ status: 404 },
			),
		),
		{ code: "PGRST205" },
	);
	await assert.rejects(
		query(async () =>
			Response.json([], { headers: { "content-range": "*/10" } }),
		),
		/Incomplete/,
	);
});

test("a nightly refresh between pages never mixes results", async () => {
	let offset = 0;
	await assert.rejects(
		query(async () => {
			const item = offset
				? { ...later, updated_at: "2026-03-01T12:00:00Z" }
				: pooled;
			const range = `${offset}-${offset}/2`;
			offset++;
			return Response.json([item], { headers: { "content-range": range } });
		}),
		/refreshed/,
	);
});

test("incompatible JSON and mismatched pairs become fetch errors", async () => {
	const paired = {
		...pooled,
		paired_model: pooled.model,
		bookmaker: pooled.model,
	};
	assert.deepEqual(await query(async () => Response.json([paired])), [paired]);
	for (const bad of [
		{ ...paired, bookmaker: null },
		{ ...paired, bookmaker: { ...paired.bookmaker, n: 2 } },
		{ ...paired, model: { ...paired.model, log_loss: null } },
		{ ...paired, calibration: [] },
		{ ...paired, calibration: [{ ...paired.calibration[0], observed: 100 }] },
	]) {
		await assert.rejects(
			query(async () => Response.json([bad])),
			/Invalid performance/,
		);
	}
});

const forecast = {
	model_version: "v1.10",
	horizon: "7d",
	model: { ...pooled.model, n: 2 },
	calibration: [{ ...pooled.calibration[0], n: 2 }],
	paired_model: pooled.model,
	paired_closing: pooled.model,
	paired_model_calibration: pooled.calibration,
	paired_closing_calibration: pooled.calibration,
};
const unmatched = {
	model_version: "v1.10",
	horizon: "30d",
	model: pooled.model,
	calibration: pooled.calibration,
	paired_model: null,
	paired_closing: null,
};
const forecasts = [
	{ ...forecast, horizon: "closing" },
	{ ...unmatched, model_version: "v1.9", horizon: "1d" },
	forecast,
	unmatched,
];

test("recorded forecasts keep the calendar order, gaps, model versions and distinct samples", () => {
	const { versions, version, series, selected } = selectForecasts(forecasts);
	assert.deepEqual(versions, ["v1.10", "v1.9"]);
	assert.equal(version, "v1.10");
	assert.deepEqual(
		series.map((item) => item.id),
		["30d", "14d", "7d", "3d", "1d", "pregame", "closing"],
	);
	assert.equal(series[4].row, undefined);
	assert.equal(selected.row, forecast);
	assert.equal(selected.row.model.n, 2);
	assert.equal(selected.row.paired_model.n, 1);
	assert.equal(
		selectForecasts(forecasts, version, "30d").selected.row,
		unmatched,
	);
	assert.equal(
		selectForecasts(forecasts, "v1.9", "7d").selected.row,
		forecasts[1],
	);
	assert.equal(selectForecasts([]).selected, undefined);
});

test("an unscored version is named and never swapped for another", () => {
	const asked = selectForecasts(forecasts, "v2+form1", "7d");
	assert.equal(asked.version, "v2+form1");
	assert.equal(asked.unscored, true);
	assert.equal(asked.selected, undefined);
	assert.ok(asked.series.every((item) => !item.row));
	assert.deepEqual(asked.versions, ["v1.10", "v1.9"]);
	assert.equal(selectForecasts(forecasts).unscored, false);
	assert.equal(selectForecasts(forecasts, "v1.9").unscored, false);
	assert.equal(selectForecasts([]).unscored, false);

	const checkpoints = select("version=v2%2Bform1&checkpoint=closing");
	assert.equal(checkpoints.version, "v2+form1");
	assert.equal(checkpoints.unscored && checkpoints.invalid, true);
	assert.equal(checkpoints.selected, undefined);
	assert.equal(select("version=v1.9").unscored, false);
	assert.equal(select("month=2026-13").unscored, false);
});

test("daily matches outrank fallback labels, even with many pregame and closing pairs", () => {
	const form = "v1.0.0+form1";
	const stale = "v1.0.0+form1stale";
	const neutral = "v1.0.0+neutral1";
	const paired = (model_version, horizon, n) => {
		const scores = { ...pooled.model, n };
		const bins = [{ ...pooled.calibration[0], n }];
		return {
			model_version,
			horizon,
			model: scores,
			paired_model: scores,
			paired_closing: scores,
			calibration: bins,
			paired_model_calibration: bins,
			paired_closing_calibration: bins,
		};
	};
	const rows = [
		paired(neutral, "1d", 1),
		paired(stale, "1d", 6),
		paired(stale, "closing", 100),
		paired(stale, "pregame", 100),
		paired(form, "7d", 4),
		paired(form, "1d", 4),
	];
	assert.equal(selectForecasts(rows).version, form);
	assert.equal(selectForecasts(rows, neutral).version, neutral);
	assert.equal(selectForecasts(rows, stale, "pregame").selected.row, rows[3]);
});

test("tied daily matches prefer broader coverage, then more observations", () => {
	const narrow = { ...unmatched, model_version: "v2" };
	const wide = { ...unmatched, model_version: "v1" };
	const second = { ...wide, horizon: "pregame" };
	assert.equal(selectForecasts([narrow, wide, second]).version, "v1");
	const larger = {
		...wide,
		model: forecast.model,
		calibration: forecast.calibration,
	};
	assert.equal(selectForecasts([narrow, larger]).version, "v1");
	assert.equal(selectForecasts([narrow, wide]).version, "v2");
});

test("forecast timestamps come from the selected cache row and can be absent", async () => {
	const updated_at = "2026-12-22T10:33:46.129433+00:00";
	const rows = await query(
		async () => Response.json([{ ...forecast, updated_at }, unmatched]),
		loadForecasts,
	);
	assert.equal(selectForecasts(rows).selected.row.updated_at, updated_at);
	assert.equal(
		selectForecasts(rows, "v1.10", "30d").selected.row.updated_at,
		undefined,
	);
});

test("future horizons never hide known scores or mask invalid known rows", async () => {
	const future = { ...forecast, model_version: "v2", horizon: "2d" };
	const rows = await query(
		async () => Response.json([future, forecast, unmatched]),
		loadForecasts,
	);
	assert.deepEqual(rows, [forecast, unmatched]);
	assert.deepEqual(selectForecasts(rows).versions, ["v1.10"]);
	await assert.rejects(
		query(
			async () => Response.json([future, { ...forecast, model: null }]),
			loadForecasts,
		),
		/Invalid forecast/,
	);
});

test("forecast RPC sends no filters and reads independent full and paired calibration", async () => {
	const result = await query(async (input, init) => {
		assert.equal(
			new URL(input).pathname,
			"/rest/v1/rpc/nhl_forecast_performance",
		);
		assert.equal(init.method, "POST");
		assert.deepEqual(JSON.parse(init.body), {});
		return Response.json(forecasts);
	}, loadForecasts);
	assert.deepEqual(result, forecasts);
	const nested = {
		...unmatched,
		calibration: undefined,
		model: { ...unmatched.model, calibration: unmatched.calibration },
	};
	const [normalized] = await query(
		async () => Response.json([nested]),
		loadForecasts,
	);
	assert.deepEqual(normalized.calibration, unmatched.calibration);
});

test("empty history is distinct from a missing forecast migration or permission failure", async () => {
	assert.deepEqual(
		await query(async () => Response.json([]), loadForecasts),
		[],
	);
	for (const [code, status] of [
		["PGRST202", 404],
		["42501", 403],
	]) {
		await assert.rejects(
			query(
				async () => Response.json({ code, message: "Unavailable" }, { status }),
				loadForecasts,
			),
			{ code },
		);
	}
});

test("rejects invalid horizons, duplicate rows, partial pairs and inconsistent calibration", async () => {
	for (const bad of [
		{},
		[forecast, forecast],
		[null],
		...[
			{ model_version: " " },
			{ horizon: "" },
			{ horizon: 2 },
			{ horizon: null },
			{ updated_at: "invalid" },
			{ updated_at: 2026 },
			{ model: { ...forecast.model, accuracy: 62 } },
			{ calibration: [] },
			{ calibration: [null] },
			{ calibration: [...pooled.calibration, ...pooled.calibration] },
			{ paired_model: null },
			{ paired_closing: { ...pooled.model, n: 2 } },
			{ paired_model_calibration: null },
			{ paired_closing_calibration: forecast.calibration },
			{
				paired_model_calibration: null,
				paired_closing_calibration: null,
				paired_model: { ...pooled.model, n: 3 },
				paired_closing: { ...pooled.model, n: 3 },
			},
		].map((change) => [{ ...forecast, ...change }]),
	]) {
		await assert.rejects(
			query(async () => Response.json(bad), loadForecasts),
			/Invalid forecast/,
		);
	}
});
