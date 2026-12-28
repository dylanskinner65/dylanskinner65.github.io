import { useMemo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import { Link as RouterLink } from "react-router-dom";
import remarkMath from "remark-math";
import { rehypeMath } from "@/registry/rehype-math";

interface MarkdownTextProps {
	content: string;
	className?: string;
	inline?: boolean;
	/** The page an excerpt comes from, where its links to "#…" lead. */
	source?: string;
}

// Kept outside the component. A new `p` for each render would replace the text
// each time, and Safari drops a click whose text is replaced halfway through.
const INLINE: Components = { p: ({ children }) => <>{children}</> };

/** Sends an excerpt's citations to the page that has them. */
const fromSource = (source: string): Components => ({
	a: ({ node: _, href, children, ...props }) =>
		href?.startsWith("#") ? (
			<RouterLink {...props} to={source + href}>
				{children}
			</RouterLink>
		) : (
			<a {...props} href={href}>
				{children}
			</a>
		),
});

/**
 * A component that renders text with support for Markdown and LaTeX.
 * Useful for titles, descriptions, and other short strings that need LaTeX support.
 */
export function MarkdownText({
	content,
	className = "",
	inline = true,
	source,
}: MarkdownTextProps) {
	const components = useMemo(
		() => ({
			...(inline && INLINE),
			...(source && fromSource(source)),
		}),
		[inline, source],
	);
	const Component = inline ? "span" : "div";
	return (
		<Component className={className}>
			<ReactMarkdown
				remarkPlugins={[remarkMath]}
				rehypePlugins={[rehypeMath]}
				// If inline is true, we don't want the default <p> wrapper to break styling
				components={components}
			>
				{content}
			</ReactMarkdown>
		</Component>
	);
}
