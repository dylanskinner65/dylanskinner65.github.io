// Checks the folder-structure rules in biome.json: kebab-case file names,
// @/ imports only, shared code → features → app, and no imports between
// features. Probe files are linted with the repo's real biome.json in a temp
// copy of the src/ layout, so loosening the config fails this test.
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
const work = mkdtempSync(join(tmpdir(), "structure-lint-"));
after(() => rmSync(work, { recursive: true, force: true }));

const config = JSON.parse(readFileSync(join(root, "biome.json"), "utf8"));
config.vcs = { enabled: false };
writeFileSync(join(work, "biome.json"), JSON.stringify(config));
cpSync(join(root, "lint"), join(work, "lint"), { recursive: true });

const RULES = {
	relative: "import through the @/ alias",
	shared:
		"shared code (components, hooks, lib, registry, types, src root) can't import",
	cross: "features don't import each other",
	app: "only src/app may import from src/app",
	unlisted: "this feature has no entry in biome.json yet",
	filename: "filename should be in kebab-case",
	barrel: "Avoid barrel files",
	reexportAll: "Do not use export all",
};

// A probe imports one path and uses it, so only the import is under test.
const uses = (path) => `import * as m from "${path}";\nexport const probe = m;`;

// path → [source, rules it must trigger (empty: must be clean)]
const PROBES = {
	"src/lib/relative-import.ts": [uses("./utils"), ["relative"]],
	"src/lib/parent-import.ts": [uses("../hooks/x"), ["relative"]],
	"src/lib/feature-import.ts": [uses("@/features/nhl/types"), ["shared"]],
	"src/components/app-import.ts": [uses("@/app/router"), ["shared"]],
	"src/registry/feature-import.ts": [
		uses("@/features/latent/api/data"),
		["shared"],
	],
	"src/root-bridge.ts": [uses("@/features/nhl/types"), ["shared"]],
	"src/features/nhl/cross-import.ts": [
		uses("@/features/latent/api/data"),
		["cross"],
	],
	"src/features/nhl/dynamic-cross-import.ts": [
		'export const probe = () => import("@/features/latent/api/data");',
		["cross"],
	],
	"src/features/search/app-import.ts": [uses("@/app/app"), ["app"]],
	"src/features/nhl/components/BadName.tsx": [
		uses("@/lib/utils"),
		["filename"],
	],
	// ./ and ../ segments inside an alias path would walk around the boundaries
	"src/features/nhl/traversal.ts": [
		uses("@/features/nhl/../latent/api/data"),
		["relative"],
	],
	"src/lib/traversal.ts": [
		uses("@/lib/../features/latent/api/data"),
		["relative"],
	],
	// a feature without its own biome.json entry can't import any feature yet
	"src/features/brand-new/own-import.ts": [
		uses("@/features/brand-new/x"),
		["unlisted"],
	],
	"src/features/brand-new/app-import.ts": [uses("@/app/router"), ["app"]],
	"src/lib/index.ts": [
		'export * from "@/lib/utils";',
		["barrel", "reexportAll"],
	],
	// allowed
	"src/features/nhl/own-import.ts": [
		'import * as a from "@/features/nhl/types";\nimport * as b from "@/lib/utils";\nexport const probe = [a, b];',
		[],
	],
	"src/app/routes/composes.ts": [
		'import * as a from "@/features/nhl/types";\nimport * as b from "@/features/latent/api/data";\nexport const probe = [a, b];',
		[],
	],
	"src/lib/shared-import.ts": [
		'import * as a from "@/hooks/use-document-meta";\nimport * as b from "react";\nexport const probe = [a, b];',
		[],
	],
	"src/main.tsx": [uses("@/app/app"), []],
};

for (const [path, [source]] of Object.entries(PROBES)) {
	mkdirSync(join(work, dirname(path)), { recursive: true });
	writeFileSync(join(work, path), `${source}\n`);
}

function lint() {
	const biome = join(root, "node_modules/@biomejs/biome/bin/biome");
	let out;
	try {
		out = execFileSync(
			process.execPath,
			[biome, "lint", "--reporter=json", "--max-diagnostics=none", "src"],
			{ cwd: work, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
		);
	} catch (e) {
		out = e.stdout;
	}
	return JSON.parse(out).diagnostics;
}

const diagnostics = lint();
const rulesFor = (path) =>
	diagnostics
		.filter((d) => d.location?.path === path)
		.map(
			(d) =>
				Object.entries(RULES).find(([, text]) =>
					d.message.includes(text),
				)?.[0] ?? `unexpected: ${d.category}: ${d.message}`,
		)
		.sort();

for (const [path, [, expected]] of Object.entries(PROBES)) {
	test(`${path} → ${expected.length ? expected.join(", ") : "clean"}`, () => {
		assert.deepEqual(rulesFor(path), [...expected].sort());
	});
}

test("every feature directory has its own boundary entry in biome.json", () => {
	const features = readdirSync(join(root, "src/features"), {
		withFileTypes: true,
	})
		.filter((d) => d.isDirectory())
		.map((d) => d.name);
	const listed = config.overrides.flatMap((o) => o.includes ?? []);
	for (const f of features) {
		assert.ok(
			listed.includes(`src/features/${f}/**`),
			`src/features/${f} has no override in biome.json`,
		);
	}
});
