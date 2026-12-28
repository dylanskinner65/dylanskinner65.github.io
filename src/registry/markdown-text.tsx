import ReactMarkdown, { type Components } from "react-markdown";
import remarkMath from "remark-math";
import { rehypeMath } from "@/registry/rehype-math";

interface MarkdownTextProps {
	content: string;
	className?: string;
	inline?: boolean;
}

// Kept outside the component. A new `p` for each render would replace the text
// each time, and Safari drops a click whose text is replaced halfway through.
const INLINE: Components = { p: ({ children }) => <>{children}</> };

/**
 * A component that renders text with support for Markdown and LaTeX.
 * Useful for titles, descriptions, and other short strings that need LaTeX support.
 */
export function MarkdownText({
	content,
	className = "",
	inline = true,
}: MarkdownTextProps) {
	const Component = inline ? "span" : "div";
	return (
		<Component className={className}>
			<ReactMarkdown
				remarkPlugins={[remarkMath]}
				rehypePlugins={[rehypeMath]}
				// If inline is true, we don't want the default <p> wrapper to break styling
				components={inline ? INLINE : undefined}
			>
				{content}
			</ReactMarkdown>
		</Component>
	);
}
