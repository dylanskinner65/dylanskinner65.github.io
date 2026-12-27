// Checks the design-system lint rules (lint/design/*.grit) three ways:
// 1. each rule on its own fixtures, line by line;
// 2. where each rule runs, with the repo's real biome.json, so loosening a
//    scope fails here;
// 3. exceptions: one comment silences one rule on one element, with a reason.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	cpSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";

const root = resolve(import.meta.dirname, "..");
const rulesDir = join(root, "lint/design");
const rules = readdirSync(rulesDir)
	.filter((f) => f.endsWith(".grit"))
	.map((f) => f.replace(".grit", ""));

const work = mkdtempSync(join(tmpdir(), "design-lint-"));
after(() => rmSync(work, { recursive: true, force: true }));

/** Every diagnostic under a folder, with the design rule it came from. */
function lint(cwd) {
	const biome = join(root, "node_modules/@biomejs/biome/bin/biome");
	let out;
	try {
		out = execFileSync(
			process.execPath,
			[biome, "lint", "--reporter=json", "--max-diagnostics=none", "."],
			{ cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
		);
	} catch (e) {
		out = e.stdout;
	}
	return JSON.parse(out).diagnostics.map((d) => ({
		path: d.location?.path,
		line: d.location?.start?.line,
		rule: d.message.match(/^Design system \(([a-z-]+)\)/)?.[1],
		severity: d.severity,
		category: d.category,
		message: d.message,
	}));
}

// ---------------------------------------------------------------- fixtures

const fixtures = join(work, "fixtures");
cpSync(join(rulesDir, "fixtures"), fixtures, { recursive: true });
writeFileSync(
	join(fixtures, "biome.json"),
	JSON.stringify({
		plugins: rules.map((r) => join(rulesDir, `${r}.grit`)),
		linter: { rules: { recommended: false } },
	}),
);
const inFixtures = lint(fixtures);

test("every rule has fixtures, and every fixture has a rule", () => {
	const folders = readdirSync(join(rulesDir, "fixtures"));
	assert.deepEqual(folders.sort(), [...rules].sort());
});

test("every rule loads and names itself in its messages", () => {
	const stray = inFixtures.filter(
		(d) => d.severity !== "info" && !rules.includes(d.rule),
	);
	assert.deepEqual(stray, []);
});

for (const rule of rules) {
	const found = (file) =>
		inFixtures.filter((d) => d.path === `${rule}/${file}` && d.rule === rule);
	const read = (file) =>
		readFileSync(join(fixtures, rule, file), "utf8").split("\n");

	test(`${rule}: flags each marked line of bad.tsx and nothing else`, () => {
		const wrong = [];
		let expected = 0;
		let seen = 0;
		// An expectation covers the lines since the previous one, so it still
		// applies after the formatter wraps a long element over several lines.
		let from = 1;
		read("bad.tsx").forEach((text, i) => {
			const mark = text.match(/expect: ([a-z-]+)( \(warning\))?/);
			if (!mark) return;
			expected++;
			const to = i + 1;
			assert.equal(mark[1], rule, `line ${to} expects another rule`);
			const hits = found("bad.tsx")
				.filter((d) => d.line >= from && d.line <= to)
				.map((d) => d.severity);
			const severity = mark[2] ? "warning" : "error";
			seen += hits.length;
			if (!hits.length || hits.some((s) => s !== severity))
				wrong.push(`lines ${from}-${to}: want ${severity}, got [${hits}]`);
			from = to + 1;
		});
		assert.ok(expected > 0, "bad.tsx has no expectations");
		assert.deepEqual(wrong, []);
		assert.equal(found("bad.tsx").length, seen, "flagged an unmarked line");
	});

	test(`${rule}: passes good.tsx`, () => {
		const lines = read("good.tsx");
		assert.deepEqual(
			found("good.tsx").map((d) => `line ${d.line}: ${lines[d.line - 1]}`),
			[],
		);
	});
}

// ------------------------------------------------------------------ scopes

const site = join(work, "site");
mkdirSync(site);
const config = JSON.parse(readFileSync(join(root, "biome.json"), "utf8"));
config.vcs = { enabled: false };
writeFileSync(join(site, "biome.json"), JSON.stringify(config));
cpSync(rulesDir, join(site, "lint/design"), { recursive: true });

// One violation per rule, whatever other rules make of it.
const jsx = (body) => `export const probe = ${body};`;
const VIOLATIONS = {
	"no-raw-colour": jsx('<p style={{ color: "#ff0000" }}>a</p>'),
	"no-palette-colour": jsx('<p className="text-red-500">a</p>'),
	"no-one-off-type": jsx('<p className="text-[11px]">a</p>'),
	"no-effects": jsx('<p className="shadow-lg">a</p>'),
	"no-restyled-components": jsx('<Card className="bg-muted">a</Card>'),
	"no-foreign-object": jsx("<foreignObject />"),
	"no-raw-plot-text": jsx("<text>25</text>"),
	"no-small-plot-labels": jsx("<Label size={10}>a</Label>"),
	"no-raw-figure-controls": jsx('<input type="range" className="h-11" />'),
	"no-raw-figure-choices": jsx('<select className="h-11" />'),
	"no-custom-chart-colours": jsx('<path stroke="var(--illustration-2)" />'),
	"no-direct-katex": 'import katex from "katex";\nexport const probe = katex;',
	"no-raw-buttons": jsx('<input type="submit" />'),
	"no-arbitrary-spacing": jsx('<p className="pl-[7px]">a</p>'),
	"no-custom-focus-styles": jsx('<a className="focus:ring-2">a</a>'),
	"no-undersized-controls": jsx('<select className="h-7 @lg:min-h-11" />'),
	"no-undersized-figure-controls": jsx('<Button className="h-10">a</Button>'),
	"no-custom-animations": jsx('<p className="animate-[x_1s]">a</p>'),
	"no-duplicate-primitives": jsx("<textarea />"),
	"no-custom-rotation": jsx('<Slider name="Rotate surface" />'),
};

const FIGURES_ONLY = [
	"no-custom-rotation",
	"no-raw-figure-choices",
	"no-undersized-figure-controls",
];
const everywhere = rules.filter((r) => !FIGURES_ONLY.includes(r));
const without = (...off) => rules.filter((r) => !off.includes(r));

// folder or file → the rules that run there. A folder gets one probe per rule.
const SCOPES = {
	// pages, features, shared code
	"src/app/routes/home/": everywhere,
	"src/features/nhl/components/": everywhere,
	"src/features/brand-new/components/": everywhere,
	"src/components/": everywhere,
	"src/lib/": everywhere,
	// registry pieces that aren't figures, such as code tabs
	"src/registry/": everywhere,
	// figures: a post's folder, now or later, the frame, the showcase
	"src/registry/kde/": rules,
	"src/registry/brand-new/": rules,
	"src/registry/brand-new/parts/": rules,
	"src/registry/figure-frame.tsx": rules,
	"src/registry/figure-links.tsx": rules,
	"src/app/routes/dev/visualization.tsx": rules,
	// each shared piece is exempt only from the rule that points to it
	"src/registry/visualization/": without("no-duplicate-primitives"),
	"src/registry/visualization/drawing.tsx": without(
		"no-duplicate-primitives",
		"no-raw-plot-text",
	),
	"src/registry/visualization/controls.tsx": without(
		"no-duplicate-primitives",
		"no-raw-figure-controls",
	),
	"src/registry/visualization/interaction.tsx": without(
		"no-duplicate-primitives",
		"no-raw-figure-controls",
	),
	"src/registry/visualization/scrubber.tsx": without(
		"no-duplicate-primitives",
		"no-raw-figure-controls",
	),
	"src/registry/visualization/colors.ts": without(
		"no-duplicate-primitives",
		"no-custom-chart-colours",
		...FIGURES_ONLY,
	),
	"src/registry/tex.tsx": everywhere.filter((r) => r !== "no-direct-katex"),
	"src/registry/rehype-math.ts": everywhere.filter(
		(r) => r !== "no-direct-katex",
	),
	"src/main.tsx": everywhere.filter((r) => r !== "no-direct-katex"),
	// data that is colours
	"src/features/nhl/utils/teams.ts": everywhere.filter(
		(r) => r !== "no-raw-colour",
	),
	"src/features/latent/components/latent-space.tsx": everywhere.filter(
		(r) => r !== "no-raw-colour",
	),
	// shadcn primitives: only what is wrong whoever writes it
	"src/components/ui/": [
		"no-custom-chart-colours",
		"no-direct-katex",
		"no-raw-figure-controls",
		"no-raw-plot-text",
	],
	// outside the site
	"scripts/": [],
};

// JSX doesn't parse in a .ts file, so a .ts file only gets the rules that can
// be broken without it.
const STRINGS = {
	"no-raw-colour": 'export const probe = "#ff0000";',
	"no-palette-colour": 'export const probe = "text-red-500";',
	"no-one-off-type": 'export const probe = "text-[11px]";',
	"no-effects": 'export const probe = "shadow-lg";',
	"no-small-plot-labels": "export const probe = { fontSize: 10 };",
	"no-custom-chart-colours": 'export const probe = "var(--chart-2)";',
	"no-direct-katex": VIOLATIONS["no-direct-katex"],
	"no-arbitrary-spacing": 'export const probe = "pl-[7px]";',
	"no-custom-focus-styles": 'export const probe = "focus:ring-2";',
	"no-custom-animations": 'export const probe = "animate-[x_1s]";',
	"no-duplicate-primitives":
		'import { Tabs } from "radix-ui";\nexport const probe = Tabs;',
};

const probes = [];
for (const [place, expected] of Object.entries(SCOPES)) {
	for (const rule of rules) {
		const sources = place.endsWith(".ts") ? STRINGS : VIOLATIONS;
		if (!sources[rule]) continue;
		const file = place.endsWith("/") ? `${place}${rule}.tsx` : place;
		probes.push({ place, rule, file, source: sources[rule], expected });
	}
}

test("every rule has a scope probe", () => {
	assert.deepEqual(Object.keys(VIOLATIONS).sort(), [...rules].sort());
});

// A named file can hold only one probe at a time, so lint once per rule.
const flagged = new Map();
for (const rule of rules) {
	rmSync(join(site, "src"), { recursive: true, force: true });
	rmSync(join(site, "scripts"), { recursive: true, force: true });
	const batch = probes.filter((p) => p.rule === rule);
	for (const { file, source } of batch) {
		mkdirSync(join(site, dirname(file)), { recursive: true });
		writeFileSync(join(site, file), `${source}\n`);
	}
	const found = lint(site);
	for (const { place, file } of batch) {
		const hit = found.some((d) => d.path === file && d.rule === rule);
		if (hit) flagged.set(place, [...(flagged.get(place) ?? []), rule]);
	}
}

for (const [place, expected] of Object.entries(SCOPES)) {
	test(`scope: ${place}`, () => {
		const probed = probes.filter((p) => p.place === place).map((p) => p.rule);
		assert.deepEqual(
			(flagged.get(place) ?? []).sort(),
			expected.filter((r) => probed.includes(r)).sort(),
		);
	});
}

// -------------------------------------------------------------- exceptions

const exceptions = join(work, "exceptions");
mkdirSync(join(exceptions, "src/registry/brand-new"), { recursive: true });
cpSync(join(site, "biome.json"), join(exceptions, "biome.json"));
cpSync(rulesDir, join(exceptions, "lint/design"), { recursive: true });

const EXCEPTIONS = {
	"reasoned.tsx": [
		`{/* biome-ignore lint/plugin/no-raw-plot-text: this label follows a path. */}
		<text>25</text>`,
		[],
	],
	"attribute.tsx": [
		`<path
			// biome-ignore lint/plugin/no-custom-chart-colours: this is the topic's own colour.
			stroke="var(--chart-2)"
		/>`,
		[],
	],
	"no-reason.tsx": [
		`{/* biome-ignore lint/plugin/no-raw-plot-text: */}
		<text>25</text>`,
		["no-raw-plot-text", "suppressions/parse"],
	],
	"other-rule.tsx": [
		`{/* biome-ignore lint/plugin/no-foreign-object: this label follows a path. */}
		<text>25</text>`,
		["no-raw-plot-text", "suppressions/unused"],
	],
	"next-element.tsx": [
		`{/* biome-ignore lint/plugin/no-raw-plot-text: this label follows a path. */}
		<text>25</text>
		<text>50</text>`,
		["no-raw-plot-text"],
	],
	"left-behind.tsx": [
		`{/* biome-ignore lint/plugin/no-raw-plot-text: this label follows a path. */}
		<g />`,
		["suppressions/unused"],
	],
};
for (const [file, [body]] of Object.entries(EXCEPTIONS))
	writeFileSync(
		join(exceptions, "src/registry/brand-new", file),
		`export const probe = (\n\t<g>\n\t\t${body}\n\t</g>\n);\n`,
	);
const inExceptions = lint(exceptions);

for (const [file, [, expected]] of Object.entries(EXCEPTIONS)) {
	test(`exception: ${file} → ${expected.join(", ") || "clean"}`, () => {
		assert.deepEqual(
			inExceptions
				.filter((d) => d.path === `src/registry/brand-new/${file}`)
				.map((d) => d.rule ?? d.category)
				.sort(),
			expected,
		);
	});
}
