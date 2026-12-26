/** Fixed digits for KaTeX and form values, without a negative zero. */
export const fmt = (v: number, digits = 3) =>
	v.toFixed(digits).replace(/^-0\.0+$/, (s) => s.slice(1));
export const signed = (v: number, digits = 3) =>
	(v > 0 ? "+" : "") + fmt(v, digits);
