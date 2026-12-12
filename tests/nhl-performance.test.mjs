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

function query(fetch) {
	const client = createClient("https://fixture.invalid", "mock-only", {
		global: { fetch },
		auth: { persistSession: false },
	});
	return loadPerformance(client, new AbortController().signal);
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
