import type { ReactNode } from "react";
import type {
	createElementProps,
	SyntaxHighlighterProps,
} from "react-syntax-highlighter";
import { Tex } from "@/registry/tex";

// Only opt-in notebook cells use math typography. Keep the original source
// for copying, and let Prism identify comments, strings and keywords.
export const renderNotebook: NonNullable<
	SyntaxHighlighterProps["renderer"]
> = ({ rows, stylesheet }) => {
	function render(node: createElementProps["node"], offset: number): ReactNode {
		if (node.type === "text") {
			const raw = String(node.value);
			return raw.split(/([A-Za-z_]\w*|\d+(?:\.\d+)?)/).map((part, i) => {
				if (i % 2 === 0) return part;
				return (
					<Tex
						textOnly
						key={`${offset}:${i.toString(10)}`}
					>{`\\texttt{${part.replaceAll("_", "\\_")}}`}</Tex>
				);
			});
		}
		const style = node.properties?.className
			?.map((name) => stylesheet[name])
			.find(Boolean);
		return (
			<span key={offset} style={style}>
				{node.children?.map(render)}
			</span>
		);
	}
	return rows.map(render);
};
