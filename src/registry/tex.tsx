import katex from "katex";
import { memo } from "react";
export const Tex = memo(function Tex({
	children,
	textOnly = false,
}: {
	children: string | number;
	textOnly?: boolean;
}) {
	// For text and code, expose just one selectable, readable text layer.
	// KaTeX hides its visual span even when there is no MathML counterpart.
	const markup = katex
		.renderToString(String(children), {
			trust: false,
			output: textOnly ? "html" : "htmlAndMathml",
		})
		.replaceAll("\u00a0", " ");
	return (
		<span
			// biome-ignore lint/security/noDangerouslySetInnerHtml: KaTeX renders trusted local formulas with trust disabled.
			dangerouslySetInnerHTML={{
				__html: textOnly
					? markup.replace(
							'class="katex-html" aria-hidden="true"',
							'class="katex-html"',
						)
					: markup,
			}}
		/>
	);
});
