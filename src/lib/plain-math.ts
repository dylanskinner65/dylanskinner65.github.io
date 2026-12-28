const SYMBOLS: Record<string, string> = {
	alpha: "α",
	beta: "β",
	chi: "χ",
	ell: "ℓ",
	epsilon: "ε",
	gamma: "γ",
	infty: "∞",
	lambda: "λ",
	mu: "μ",
	pi: "π",
	sigma: "σ",
	theta: "θ",
};
const PLAIN = "0123456789+-=()";
const SUPERSCRIPT = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾";
const SUBSCRIPT = "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎";

function script(mark: string, value: string) {
	const glyphs = mark === "^" ? SUPERSCRIPT : SUBSCRIPT;
	const at = [...value].map((character) => PLAIN.indexOf(character));
	// Unicode has no raised or lowered form of most letters, so keep the mark.
	return at.includes(-1) ? mark + value : at.map((i) => glyphs[i]).join("");
}

/**
 * A title with its short maths written as Unicode text, so `$L^1$` reads "L¹".
 * For places that can't load KaTeX, such as the site header. An unknown command
 * is left as written, and a test fails if a published title has one.
 */
export function plainMath(title: string) {
	return title.replace(/\\\$|\$([^$]+)\$/g, (source, tex?: string) => {
		if (tex === undefined) return "$";
		// "$5 and $10" is money.
		if (tex !== tex.trim()) return source;
		return tex
			.replace(/\\([a-z]+)\s*/gi, (command, name) => SYMBOLS[name] ?? command)
			.replace(/([\^_])(?:\{([^{}]*)\}|([^\\{}]))/gu, (_, mark, group, one) =>
				script(mark, group ?? one),
			);
	});
}
