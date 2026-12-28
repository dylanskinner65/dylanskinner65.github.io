import { type ComponentProps, memo } from "react";
import type { SyntaxHighlighterProps } from "react-syntax-highlighter";
import { useTheme } from "@/components/theme-provider";
import { SyntaxHighlighter } from "@/lib/syntax-highlighting";
import { SidewaysScroll } from "@/registry/sideways-scroll";
import { darkSyntax, lightSyntax } from "@/registry/syntax-theme";

const NAMES: Record<string, string> = {
	javascript: "JavaScript",
	json: "JSON",
	python: "Python",
	r: "R",
	typescript: "TypeScript",
};

function Pre(props: ComponentProps<typeof SidewaysScroll>) {
	return <SidewaysScroll as="pre" {...props} />;
}

/**
 * Highlighted code for a flush card. It scrolls sideways if it can't fit.
 *
 * Highlighting is slow, and a link to a section renders each CodeTabs again
 * before it jumps, so only do it for new props or another theme. That needs the
 * same `renderer` each time, not a new function.
 */
export const Code = memo(function Code({
	language,
	label,
	children,
	size = "default",
	wrap = false,
	renderer,
}: {
	language: string;
	/** Its spoken name, when the language alone doesn't tell it apart. */
	label?: string;
	children: string;
	/** `sm` is for two panels side by side. */
	size?: "default" | "sm";
	/** Wrap long lines, with a hanging indent. */
	wrap?: boolean;
	renderer?: SyntaxHighlighterProps["renderer"];
}) {
	const { resolvedTheme } = useTheme();
	const name = NAMES[language.toLowerCase()];
	return (
		<SyntaxHighlighter
			language={language}
			renderer={renderer}
			PreTag={Pre}
			label={label || (name ? `${name} code` : "Code")}
			style={resolvedTheme === "dark" ? darkSyntax : lightSyntax}
			wrapLongLines={wrap}
			lineProps={
				wrap
					? {
							style: {
								display: "block",
								paddingInlineStart: "2ch",
								textIndent: "-2ch",
								overflowWrap: "anywhere",
							},
						}
					: undefined
			}
			customStyle={{
				padding: wrap || size === "sm" ? "1rem" : "1.5rem",
				margin: 0,
				fontSize: size === "sm" ? "0.75rem" : "0.85rem",
				lineHeight: "1.7",
				maxWidth: "100%",
				// Leave these to the card and to .sideways-scroll.
				background: undefined,
				overflow: undefined,
			}}
			// The theme's own background would stripe each wrapped line.
			// className is restated because codeTagProps replaces the default.
			codeTagProps={{
				className: `language-${language}`,
				style: { background: "transparent" },
			}}
		>
			{children}
		</SyntaxHighlighter>
	);
});
