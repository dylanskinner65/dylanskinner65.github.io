// Checks which browser suites a pull request runs. The import test follows the
// code from the pages each suite opens, so moving or sharing a file can't
// quietly drop it from its suite.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { suitesFor } from "./browser/scope.mjs";

const root = join(import.meta.dirname, "..");
const both = ["figures", "dashboard"];

function expects(suites, ...paths) {
	for (const path of paths)
		assert.deepEqual(
			suitesFor([path]),
			suites,
			`${path} runs the wrong suites`,
		);
}

test("articles and their figures run the figure checks", () => {
	expects(
		["figures"],
		"src/content/blog/xgboost.md",
		"src/registry/xgboost/gain.tsx",
		"src/registry/new-figure/new-figure.tsx",
		"src/registry/prose.tsx",
		"src/app/routes/dev/visualization.tsx",
		"public/media/blog/xgboost/xgboost-logo.png",
		"tests/browser/posts.json",
	);
});

test("the NHL pages and the writing map run the dashboard checks", () => {
	expects(
		["dashboard"],
		"src/features/nhl/components/shot-map.tsx",
		"src/features/latent/components/latent-space.tsx",
		"src/app/routes/home/writing.tsx",
		"public/latent/manifest.json",
		"tests/browser/dashboard_fixture.py",
	);
});

test("shared code, dependencies and the checks themselves run both", () => {
	expects(
		both,
		"src/registry/visualization/plot.tsx",
		"src/components/ui/button.tsx",
		"src/lib/utils.ts",
		"src/index.css",
		"src/app/layout/main-layout.tsx",
		"src/app/router.tsx",
		"index.html",
		"package.json",
		"package-lock.json",
		"vite.config.ts",
		"tests/browser/figures.py",
		"tests/browser/scope.mjs",
		".github/workflows/browser.yml",
	);
	expects(both, "src/a-new-folder/file.ts", "something-new.config.js");
});

test("documentation and tools run neither", () => {
	expects(
		[],
		"README.md",
		"DESIGN.md",
		"AGENTS.md",
		"docs/static-graphs.md",
		"tests/browser/README.md",
		"tests/kde.test.mjs",
		"lint/design/no-effects.grit",
		"deploy/Caddyfile",
		".github/workflows/check.yml",
		"public/resume.pdf",
	);
});

test("one relevant file is enough, in any order", () => {
	assert.deepEqual(suitesFor(["README.md", "src/registry/kde/kde.tsx"]), [
		"figures",
	]);
	assert.deepEqual(
		suitesFor([
			"src/features/nhl/types.ts",
			"README.md",
			"src/registry/kde/kde.tsx",
		]),
		both,
	);
});

test("the command reads git's list, and runs both when the list is empty", () => {
	const run = (input) =>
		JSON.parse(
			execFileSync(process.execPath, [join(root, "tests/browser/scope.mjs")], {
				input,
				encoding: "utf8",
			}),
		);
	assert.deepEqual(run("README.md\0docs/a file.md\0"), []);
	assert.deepEqual(run("README.md\0src/registry/kde/kde.tsx\0"), ["figures"]);
	assert.deepEqual(run(""), both);
});

/** Every file in src/ that a page imports, directly or not. */
function imported(entries) {
	const seen = new Set();
	const queue = entries.map((path) => join(root, path));
	while (queue.length) {
		const file = queue.pop();
		if (seen.has(file)) continue;
		seen.add(file);
		if (!/\.tsx?$/.test(file)) continue;
		const { importedFiles } = ts.preProcessFile(
			readFileSync(file, "utf8"),
			true,
			true,
		);
		for (const { fileName } of importedFiles) {
			if (!fileName.startsWith("@/")) continue;
			const path = join(root, "src", fileName.slice(2).split("?")[0]);
			const found = ["", ".ts", ".tsx"]
				.map((end) => path + end)
				.find((p) => /\.\w+$/.test(p) && existsSync(p));
			assert.ok(
				found,
				`${relative(root, file)} imports ${fileName}, which this test can't find`,
			);
			queue.push(found);
		}
	}
	return [...seen].map((path) => relative(root, path));
}

const pages = {
	figures: [
		"src/app/routes/blog-post.tsx",
		"src/app/routes/dev/visualization.tsx",
	],
	dashboard: [
		"src/app/routes/home/home.tsx",
		"src/app/routes/latent-lab.tsx",
		"src/app/routes/live-nhl.tsx",
		"src/app/routes/nhl-performance.tsx",
	],
};

for (const [suite, entries] of Object.entries(pages))
	test(`everything the ${suite} pages import runs the ${suite} checks`, () => {
		const files = imported(entries);
		assert.ok(files.length > 40, `only found ${files.length} files`);
		const missed = files.filter((path) => !suitesFor([path]).includes(suite));
		assert.deepEqual(missed, []);
	});
