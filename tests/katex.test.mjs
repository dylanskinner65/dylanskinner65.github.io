import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

test("the site's KaTeX stylesheet matches the Markdown renderer", () => {
	// KaTeX 0.18 renamed the sizing classes used by 0.16. Mixing the two
	// silently renders subscripts and superscripts at the base font size.
	const site = createRequire(import.meta.url);
	const renderer = createRequire(site.resolve("rehype-katex"));
	assert.equal(site("katex").version, renderer("katex").version);
});
