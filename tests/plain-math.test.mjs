import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { runnerImport } from "vite";
import { parse } from "yaml";

const {
	module: { plainMath },
} = await runnerImport("./src/lib/plain-math.ts");

test("short maths becomes Unicode text", () => {
	for (const [title, want] of [
		["Using $L^1$ Regularization", "Using L¹ Regularization"],
		["$L^{1}$ and $L^2$", "L¹ and L²"],
		["$\\chi^2$, $\\beta_{10}$ and $10^{-3}$", "χ², β₁₀ and 10⁻³"],
		["$\\ell_1$ or $\\lambda x$", "ℓ₁ or λx"],
		["$x^n$", "x^n"],
	])
		assert.equal(plainMath(title), want);
});

test("words, prices and unknown commands are left alone", () => {
	for (const [title, want] of [
		["Plain title", "Plain title"],
		["From $5 to $10", "From $5 to $10"],
		["Costs \\$5", "Costs $5"],
		["$\\frac{1}{2}$", "\\frac{1}{2}"],
	])
		assert.equal(plainMath(title), want);
});

test("no published title shows raw maths in the command palette", () => {
	for (const kind of ["blog", "projects", "talks"]) {
		const folder = `src/content/${kind}`;
		for (const file of readdirSync(folder).filter((f) => f.endsWith(".md"))) {
			const source = readFileSync(`${folder}/${file}`, "utf8");
			const { title } = parse(source.split(/^---\s*$/m)[1]);
			// If this fails, teach src/lib/plain-math.ts the notation.
			assert.doesNotMatch(plainMath(title), /[$\\^_{}]/, `${folder}/${file}`);
		}
	}
});
