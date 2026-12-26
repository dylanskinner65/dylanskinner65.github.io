// Decides which browser suites a change needs. Run by .github/workflows/browser.yml:
//
//     git diff --name-only --no-renames -z BASE HEAD | node tests/browser/scope.mjs
//
// It prints the suites as JSON. A file that no rule below names runs both, so a
// new shared folder is tested until someone says it needn't be.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const none = [];
const figures = ["figures"];
const dashboard = ["dashboard"];
const both = [...figures, ...dashboard];

// The first match wins.
const rules = [
	// Posts, projects and talks. Editing one also rebuilds the writing map, whose
	// data in public/latent/ has its own rule.
	[/^src\/content\/.+\/.+\.md$/, figures],

	// Words for people, and tools that never reach a page.
	[/\.md$/, none],
	[/^(\.agents|\.husky|\.impeccable|\.superset|deploy|docs|lint)\//, none],
	[/^\.(gitignore|biomeignore)$|^(biome|components)\.json$/, none],
	[/^tests\/([^/]+\.test\.mjs$|fixtures\/)/, none],
	[/^\.github\/(?!workflows\/browser\.yml$)/, none],
	[/^scripts\/forest_digits\.py$/, none],
	// Pages that neither suite opens.
	[/^src\/app\/routes\/(blog|projects?|search|talks?|not-found)\.tsx$/, none],
	[/^public\/(slides|decks|papers)\/|^public\/resume\.pdf$/, none],

	// Used by the articles and the dashboards.
	[
		/^src\/registry\/(visualization\/|(tex|markdown-text)\.tsx$|rehype-math\.ts$)/,
		both,
	],
	[/^src\/features\/articles\/components\/blog-illustration\.tsx$/, both],
	[/^src\/registry\/(page-header|row-list)\.tsx$/, dashboard],

	[/^src\/(registry|features\/articles|app\/routes\/dev)\//, figures],
	[/^src\/app\/routes\/blog-post\.tsx$/, figures],
	[/^public\/media\//, figures],
	[/^tests\/browser\/(articles\.py|posts\.json)$/, figures],

	[/^src\/content\/selected-writing\.json$/, dashboard],
	[/^src\/(features\/(nhl|latent)|app\/routes\/home)\//, dashboard],
	[/^src\/app\/routes\/(live-nhl|nhl-performance|latent-lab)\.tsx$/, dashboard],
	[/^(public|scripts)\/latent\//, dashboard],
	[/^tests\/browser\/dashboard_\w+\.py$/, dashboard],
];

/** The suites for some changed paths, in a fixed order. */
export function suitesFor(paths) {
	const wanted = new Set(
		paths.flatMap(
			(path) => rules.find(([rule]) => rule.test(path))?.[1] ?? both,
		),
	);
	return both.filter((suite) => wanted.has(suite));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
	const paths = readFileSync(0, "utf8").split("\0").filter(Boolean);
	// A pull request always changes something, so an empty list is a mistake.
	console.log(JSON.stringify(paths.length ? suitesFor(paths) : both));
}
