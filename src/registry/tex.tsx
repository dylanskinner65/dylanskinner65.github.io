import katex from "katex";
import { memo } from "react";
export const Tex = memo(function Tex({
	children,
}: {
	children: string | number;
}) {
	// The expressions are built from fixed labels and numeric model outputs.
	return (
		<span
			// biome-ignore lint/security/noDangerouslySetInnerHtml: KaTeX renders trusted local formulas with trust disabled.
			dangerouslySetInnerHTML={{
				__html: katex
					.renderToString(String(children), { trust: false })
					.replaceAll("\u00a0", " "),
			}}
		/>
	);
});
