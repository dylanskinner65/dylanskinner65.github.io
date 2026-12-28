// The colours of highlighted code, and the markup of code and display maths
// that can scroll sideways. tests/browser/figures.py scrolls them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

// One server, so that Prose and ThemeProvider share a theme context.
const vite = await createServer({
	server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());
const { darkSyntax, lightSyntax } = await vite.ssrLoadModule(
	"/src/registry/syntax-theme.ts",
);
const { hiddenEdges } = await vite.ssrLoadModule(
	"/src/registry/sideways-scroll.tsx",
);
const { Compare } = await vite.ssrLoadModule("/src/registry/compare.tsx");
const { Prose } = await vite.ssrLoadModule("/src/registry/prose.tsx");
const { ThemeProvider } = await vite.ssrLoadModule(
	"/src/components/theme-provider.tsx",
);

const css = readFileSync("src/index.css", "utf8");
/** The tokens set by every block with this selector, as { name: value }. */
const tokens = (selector) =>
	Object.fromEntries(
		css
			.split("}")
			.filter((block) => block.split("{")[0].trim().endsWith(selector))
			.flatMap((block) => [...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)])
			.map(([, name, value]) => [name, value]),
	);
const root = tokens(":root");
const themes = {
	light: [lightSyntax, root],
	dark: [darkSyntax, { ...root, ...tokens('[data-theme="dark"]') }],
};

/** A hex, hsl() or var() colour, as three channels from 0 to 1. */
function rgb(color, vars) {
	const token = /^var\((--[\w-]+)\)$/.exec(color)?.[1];
	if (token) return rgb(vars[token], vars);
	if (/^#[\da-f]{6}$/i.test(color))
		return [1, 3, 5].map(
			(i) => Number.parseInt(color.slice(i, i + 2), 16) / 255,
		);
	const hsl = /^hsl\((\d+), (\d+)%, (\d+)%\)$/.exec(color);
	assert.ok(hsl, `can't read the colour ${color}`);
	const [h, s, l] = [hsl[1] / 30, hsl[2] / 100, hsl[3] / 100];
	return [0, 8, 4].map((n) => {
		const k = (n + h) % 12;
		return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
	});
}
const mix = (over, under, alpha) =>
	over.map((v, i) => v * alpha + under[i] * (1 - alpha));
const luminance = (color) =>
	color
		.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
		.reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
function contrast(a, b) {
	const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
	return (light + 0.05) / (dark + 0.05);
}

/** What code can sit on. */
function surfaces(vars) {
	const page = rgb(vars["--background"], vars);
	return {
		card: rgb(vars["--card"], vars),
		// The two sides of Compare, 5% of a colour over the page.
		bad: mix(rgb(vars["--destructive"], vars), page, 0.05),
		good: mix(rgb(vars["--success"], vars), page, 0.05),
	};
}

test("the contrast formula agrees with axe on the colour it flagged", () => {
	const old = contrast(rgb("#4078f2", {}), rgb("#ffffff", {}));
	assert.ok(Math.abs(old - 4.04) < 0.01, `${old}`);
});

for (const [name, [syntax, vars]] of Object.entries(themes)) {
	test(`every token of ${name} code reaches 4.5:1 on each card`, () => {
		const cards = surfaces(vars);
		// Prism's token names. The other keys are selectors that inline styles skip.
		const names = Object.keys(syntax).filter(
			(key) => /^[a-z-]+$/.test(key) && syntax[key].color,
		);
		assert.ok(names.length > 20);
		const faint = [];
		for (const key of [...names, 'code[class*="language-"]'])
			for (const [card, surface] of Object.entries(cards)) {
				const ratio = contrast(rgb(syntax[key].color, vars), surface);
				if (ratio < 4.5) faint.push(`${key} on ${card}: ${ratio.toFixed(2)}`);
			}
		assert.deepEqual(faint, []);
	});

	test(`${name} code tells strings, comments, names and keywords apart`, () => {
		const kinds = ["string", "comment", "function", "keyword", "number"];
		const colors = kinds.map((kind) => rgb(syntax[kind].color, vars).join());
		assert.equal(new Set(colors).size, kinds.length);
	});
}

test("a comparison marks each side with a readable sign, not only a colour", () => {
	const side = (kind, tone) => ({
		kind,
		tone,
		label: `The ${tone} one`,
		lang: "text",
		code: "one line",
	});
	for (const kind of ["code", "list"])
		for (const [tone, sign] of [
			["bad", "−"],
			["good", "+"],
			["neutral", "•"],
		]) {
			const html = renderToStaticMarkup(
				createElement(
					ThemeProvider,
					null,
					createElement(Compare, {
						left: side(kind, tone),
						right: side(kind, tone),
					}),
				),
			);
			const what = `${tone} ${kind}`;
			const signs = [
				...html.matchAll(/<span [^>]*style="color:([^"]+)">([−+•])<\/span>/g),
			];
			assert.deepEqual(
				signs.map(([, , text]) => text),
				[sign, sign],
				what,
			);
			// Status colours on the headings were 4.01:1 and 3.82:1.
			assert.match(html, /<div class="[^"]*\btext-foreground\b[^"]*">/, what);
			assert.doesNotMatch(html, /text-(?:destructive|success)/, what);
			for (const [name, [, vars]] of Object.entries(themes)) {
				const cards = surfaces(vars);
				const surface = cards[tone] ?? cards.card;
				for (const color of [signs[0][1], "var(--foreground)"]) {
					const ratio = contrast(rgb(color, vars), surface);
					assert.ok(ratio >= 4.5, `${what} ${color} in ${name}: ${ratio}`);
				}
			}
		}
});

test("only an edge with something behind it is marked", () => {
	const at = (scrollLeft, scrollWidth = 471) =>
		hiddenEdges({ scrollLeft, scrollWidth, clientWidth: 358 });
	assert.equal(at(0, 358), null);
	assert.equal(at(0, 359), null); // a rounded width
	assert.equal(at(0), "end");
	assert.equal(at(50), "both");
	assert.equal(at(113), "start");
	assert.equal(at(112.4), "start"); // Zoomed browsers stop short of the end.
});

test("the cue at an edge stays out of the way of the text", () => {
	const cue = css
		.slice(
			css.indexOf(".sideways-scroll {"),
			css.indexOf("/* No orphaned last words"),
		)
		.replace(/\s+/g, " ");
	// Flat cards are all that the contrast tests above measure, so nothing may
	// be painted higher than the padding. The browser checks measure both.
	assert.match(cue, /--cue: \S+ 3px no-repeat;/);
	assert.equal(cue.match(/gradient\(/g).length, 2);
	assert.equal(cue.match(/(?:left|right) bottom \/ var\(--cue\)/g).length, 2);
	for (const [, value] of cue.matchAll(/background: ([^;]+);/g))
		assert.match(
			value,
			/^var\(--cue-(?:start|end)\)(?:, var\(--cue-start\))?$/,
		);
});

test("a display equation scrolls even where Prose doesn't render it", () => {
	const [, rule] = /\n\.katex-display \{([^}]+)\}/.exec(css);
	assert.match(rule, /\boverflow-x-auto overflow-y-hidden\b/);
});

test("code and maths that haven't overflowed add no tab stops", () => {
	const fence = "```";
	const html = renderToStaticMarkup(
		createElement(
			MemoryRouter,
			null,
			createElement(
				ThemeProvider,
				null,
				createElement(Prose, {
					content: `$$\nx^2\n$$\n\n${fence}python\nx = 1\n${fence}\n\n:::code-tabs\n${fence}python\ny = 2\n${fence}\n:::`,
				}),
			),
		),
	);
	const [math] = html.match(/<[^>]*katex-display[^>]*>/);
	assert.match(math, /^<span /);
	assert.match(math, /sideways-scroll/);
	// The posts' own rules select .prose > .katex-display > .katex.
	assert.match(
		html,
		/<div class="prose"><span class="[^"]*katex-display[^"]*"><span class="katex">/,
	);
	assert.match(html, /<math [^>]*display="block"/);
	assert.match(html, /<span class="katex-html" aria-hidden="true">/);
	assert.equal(html.match(/<pre[^>]*sideways-scroll/g).length, 2);
	for (const [box] of html.matchAll(
		/<[^>]*(?:sideways-scroll|role="tabpanel")[^>]*>/g,
	))
		assert.doesNotMatch(box, /tabindex/i);
});
