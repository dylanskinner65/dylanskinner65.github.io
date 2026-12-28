import { oneDark, oneLight } from "@/lib/syntax-highlighting";
import {
	blue,
	green,
	orange,
	pencil,
	rose,
	teal,
} from "@/registry/visualization/colors";

type Theme = typeof oneLight;

const paint = (color: string, tokens: string[]): Theme =>
	Object.fromEntries(tokens.map((token) => [token, { color }]));

const shared: Theme = {
	...paint(pencil, ["prolog", "cdata"]),
	comment: { color: pencil, fontStyle: "italic" },
	...paint("var(--accent-foreground)", ["number", "boolean"]),
};

/**
 * One Light and One Dark, with the tokens under 4.5:1 on a card moved to the
 * nearest house ink. tests/code.test.mjs measures every token in both.
 */
export const lightSyntax: Theme = {
	...oneLight,
	...paint(blue, ["function", "operator", "variable"]),
	...paint(green, [
		"string",
		"builtin",
		"char",
		"selector",
		"inserted",
		"regex",
		"attr-value",
		"attr-value > .token.punctuation",
	]),
	...paint(orange, ["class-name", "attr-name", "constant", "atrule"]),
	...paint(rose, ["property", "tag", "symbol", "deleted", "important"]),
	...paint(teal, ["url"]),
	...shared,
};

export const darkSyntax: Theme = { ...oneDark, ...shared };
