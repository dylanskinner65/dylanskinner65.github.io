// Runs the design-system lint rules (lint/design/*.grit) over fixture files and
// checks that every "expect: <rule>" line is flagged by that rule and that the
// good fixture is clean.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	cpSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, test } from "node:test";

const root = resolve(import.meta.dirname, "..");
const rulesDir = join(root, "lint/design");
const rules = readdirSync(rulesDir).filter((f) => f.endsWith(".grit"));
const work = mkdtempSync(join(tmpdir(), "design-lint-"));
after(() => rmSync(work, { recursive: true, force: true }));

cpSync(join(rulesDir, "fixtures"), work, { recursive: true });
writeFileSync(
	join(work, "biome.json"),
	JSON.stringify({
		plugins: rules.map((r) => join(rulesDir, r)),
		linter: { rules: { recommended: false } },
	}),
);

function lint(file) {
	const biome = join(root, "node_modules/@biomejs/biome/bin/biome");
	let out;
	try {
		out = execFileSync(
			process.execPath,
			[biome, "lint", "--reporter=json", "--max-diagnostics=none", file],
			{
				cwd: work,
				encoding: "utf8",
				stdio: ["ignore", "pipe", "pipe"],
			},
		);
	} catch (e) {
		out = e.stdout;
	}
	const report = JSON.parse(out);
	return report.diagnostics
		.filter((d) => d.category === "plugin" || d.category?.startsWith("plugin/"))
		.map((d) => ({ message: d.message, line: d.location.start.line }));
}

const MESSAGE_TO_RULE = {
	"raw colour": "no-raw-colour",
	"palette colour": "no-palette-colour",
	"one-off type": "no-one-off-type",
	"shadow, glow": "no-effects",
	"restyled system component": "no-restyled-components",
};
const ruleOf = (d) =>
	Object.entries(MESSAGE_TO_RULE).find(([k]) => d.message.includes(k))?.[1];

test("every rule compiles and loads", () => {
	assert.equal(rules.length, 5);
	const diagnostics = lint("good.tsx");
	assert.ok(Array.isArray(diagnostics));
});

test("bad fixture: each marked line gets its rule", () => {
	const lines = readFileSync(join(work, "bad.tsx"), "utf8").split("\n");
	const found = lint("bad.tsx");
	const missing = [];
	// An expectation covers the lines since the previous expectation, so it
	// still applies after the formatter wraps a long element over several lines.
	let from = 1;
	lines.forEach((l, i) => {
		const m = l.match(/expect: ([a-z-]+)/);
		if (!m || l.trimStart().startsWith("//")) return;
		const to = i + 1;
		if (
			!found.some((d) => d.line >= from && d.line <= to && ruleOf(d) === m[1])
		) {
			missing.push(
				`line ${to} (${m[1]}): ${lines
					.slice(from - 1, to)
					.join(" ")
					.replace(/\s+/g, " ")
					.trim()}`,
			);
		}
		from = to + 1;
	});
	assert.deepEqual(missing, []);
});

test("good fixture: no design diagnostics", () => {
	const found = lint("good.tsx");
	const lines = readFileSync(join(work, "good.tsx"), "utf8").split("\n");
	assert.deepEqual(
		found.map(
			(d) => `line ${d.line} (${ruleOf(d)}): ${lines[d.line - 1].trim()}`,
		),
		[],
	);
});
