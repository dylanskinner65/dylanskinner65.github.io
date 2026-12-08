import { AlertCircle } from "lucide-react";
import React, { type ReactNode, useLayoutEffect, useRef } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import { Link, useLocation } from "react-router-dom";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { visit } from "unist-util-visit";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useTheme } from "../hooks/ThemeContext";
import type { ContentMetadata } from "../hooks/useContent";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import {
	oneDark,
	oneLight,
	SyntaxHighlighter,
} from "../lib/syntaxHighlighting";
import { BlogPostLayout } from "./BlogPostLayout";
import { CodeTabs } from "./CodeTabs";
import { Compare, type CompareKind, type CompareTone } from "./Compare";
import { CopyButton } from "./CopyButton";

function CopyCodeBlock({
	language,
	value,
	...props
}: {
	language: string;
	value: string;
	[key: string]: any;
}) {
	const { resolvedTheme } = useTheme();
	const syntaxTheme = resolvedTheme === "dark" ? oneDark : oneLight;

	return (
		<Card className="not-prose my-12 w-full gap-0 overflow-hidden py-0 font-sans">
			<div className="flex items-center justify-between border-b bg-muted/50 py-1.5 pr-1.5 pl-4">
				<span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
					{language || "code"}
				</span>
				<CopyButton text={value} />
			</div>
			<div className="w-full overflow-hidden">
				<SyntaxHighlighter
					language={language}
					style={syntaxTheme}
					customStyle={{
						padding: "1.5rem",
						background: "transparent",
						margin: 0,
						fontSize: "0.85rem",
						lineHeight: "1.7",
						overflowX: "auto",
						maxWidth: "100%",
					}}
					// See Compare.tsx: the global `code` background would otherwise stripe
					// each wrapped line. Invisible against this panel, but kept in sync.
					codeTagProps={{
						className: `language-${language}`,
						style: { background: "transparent" },
					}}
					{...props}
				>
					{value}
				</SyntaxHighlighter>
			</div>
		</Card>
	);
}

// Custom Remark plugin to transform directives into HTML nodes that react-markdown can handle
function remarkDirectiveTransformer() {
	return (tree: any) => {
		// Assigns each `code-tabs` directive a document-order search-param key
		// (lang, lang2, lang3, ...) so multiple tab groups on one page don't
		// share (and fight over) the same `?lang=` param. Stamped here, at
		// parse time, rather than via a React counter during render: parsing
		// runs once per content string with no double-invocation concerns
		// (unlike StrictMode-doubled render-phase state), so dev and prod
		// builds are guaranteed to agree on numbering.
		let codeTabsIndex = 0;

		visit(tree, (node) => {
			if (
				node.type === "containerDirective" ||
				node.type === "leafDirective" ||
				node.type === "textDirective"
			) {
				if (node.name && /^[a-z]/i.test(node.name)) {
					if (!node.data) node.data = {};
					const data = node.data;
					data.hName = node.name;
					data.hProperties = node.attributes || {};
					if (node.name === "theorem") {
						data.hName = "div";
						data.hProperties.className =
							"my-12 border-l-2 border-primary bg-accent/50 px-6 py-2";
					}
					if (node.name === "code-tabs") {
						data.hProperties.paramkey =
							codeTabsIndex === 0 ? "lang" : `lang${codeTabsIndex + 1}`;
						codeTabsIndex += 1;
					}
				} else {
					const prefix =
						node.type === "containerDirective"
							? ":::"
							: node.type === "leafDirective"
								? "::"
								: ":";
					node.type = "text";
					node.value = prefix + node.name;
				}
			}
		});
	};
}

function parseFencedCodeChild(codeChild: React.ReactNode): {
	lang: string;
	value: string;
} | null {
	if (!React.isValidElement(codeChild)) return null;
	const { className = "", children } = codeChild.props as {
		className?: string;
		children?: React.ReactNode;
	};
	const match = /language-(\w+)/.exec(className);
	const lang = match ? match[1] : className.replace("language-", "") || "text";
	const value = String(children ?? "").replace(/\n$/, "");
	return { lang, value };
}

function langLabel(lang: string): string {
	if (lang === "python") return "Python";
	if (lang === "typescript" || lang === "javascript") return "TypeScript";
	return lang.toUpperCase();
}

/** Fenced blocks only — inline code is a bare `code` node without a `pre` parent. */
function MarkdownPre({ children }: { children?: React.ReactNode }) {
	const parsed = parseFencedCodeChild(children);
	if (!parsed) return <pre>{children}</pre>;
	return <CopyCodeBlock language={parsed.lang} value={parsed.value} />;
}

function isFencedPreElement(
	child: React.ReactNode,
): child is React.ReactElement {
	return (
		React.isValidElement(child) &&
		(child.type === "pre" || child.type === MarkdownPre)
	);
}

interface CodeTabsDirectiveProps {
	children?: React.ReactNode;
	paramkey?: string;
}

interface CompareDirectiveProps {
	children?: React.ReactNode;
	leftlabel?: string;
	lefttone?: CompareTone;
	rightlabel?: string;
	righttone?: CompareTone;
	kind?: CompareKind;
}

const markdownComponents: Components & {
	"code-tabs": React.FC<CodeTabsDirectiveProps>;
	compare: React.FC<CompareDirectiveProps>;
} = {
	"code-tabs": ({ children, paramkey }) => {
		const blocks = (Array.isArray(children) ? children : [children])
			.filter(isFencedPreElement)
			.map((pre) => {
				const parsed = parseFencedCodeChild(
					(pre as React.ReactElement<{ children?: React.ReactNode }>).props
						.children,
				);
				if (!parsed) return null;
				return {
					lang: parsed.lang,
					label: langLabel(parsed.lang),
					code: parsed.value,
				};
			})
			.filter((block): block is NonNullable<typeof block> => block !== null);
		return <CodeTabs blocks={blocks} paramKey={paramkey || "lang"} />;
	},
	compare: ({ children, leftlabel, lefttone, rightlabel, righttone, kind }) => {
		const codeBlocks = (Array.isArray(children) ? children : [children])
			.filter(isFencedPreElement)
			.map((pre) =>
				parseFencedCodeChild(
					(pre as React.ReactElement<{ children?: React.ReactNode }>).props
						.children,
				),
			)
			.filter((block): block is NonNullable<typeof block> => block !== null);
		const [left, right] = codeBlocks;
		if (!left || !right) return null;
		return (
			<Compare
				left={{
					label: leftlabel || "",
					tone: lefttone || "neutral",
					kind,
					lang: left.lang,
					code: left.value,
				}}
				right={{
					label: rightlabel || "",
					tone: righttone || "neutral",
					kind,
					lang: right.lang,
					code: right.value,
				}}
			/>
		);
	},
	h2: ({ children }) => (
		<h2 className="text-4xl md:text-5xl mt-20 mb-8 italic border-b-2 border-foreground/5 pb-4 text-foreground">
			{children}
		</h2>
	),
	h3: ({ children }) => (
		<h3 className="text-3xl md:text-4xl mt-16 mb-6 italic text-foreground">
			{children}
		</h3>
	),
	h4: ({ children }) => (
		<h4 className="text-2xl md:text-3xl mt-12 mb-4 italic text-foreground">
			{children}
		</h4>
	),
	h5: ({ children }) => (
		<h5 className="text-xl md:text-2xl mt-10 mb-4 italic text-foreground">
			{children}
		</h5>
	),
	figure: ({ children }) => {
		const childrenArray = React.Children.toArray(children).filter(
			(child) => typeof child !== "string" || child.trim().length > 0,
		);
		const image = childrenArray[0];
		const caption = childrenArray.slice(1);
		return (
			<figure className="flex flex-col items-center my-12">
				<div className="w-full flex justify-center">{image}</div>
				{caption.length > 0 && (
					<figcaption className="mt-4 text-center italic opacity-60 text-sm md:text-base max-w-3xl">
						{caption}
					</figcaption>
				)}
			</figure>
		);
	},
	ol: ({ children }) => (
		<ol className="list-decimal list-outside space-y-4 my-8 ml-8">
			{children}
		</ol>
	),
	ul: ({ children }) => (
		<ul className="list-disc list-outside space-y-2 my-8 ml-8">{children}</ul>
	),
	li: ({ children }) => (
		<li className="text-foreground/80 leading-relaxed pl-2 marker:text-primary marker:font-bold">
			{children}
		</li>
	),
	img: ({ src, alt, className, ...props }) => (
		<img
			src={src}
			alt={alt}
			{...props}
			className={
				className ||
				"w-full h-auto rounded-none shadow-2xl border border-foreground/5"
			}
		/>
	),
	table: ({ children }) => (
		<Card className="not-prose my-6 w-full py-2 md:my-12">
			<Table>{children}</Table>
		</Card>
	),
	thead: ({ children }) => <TableHeader>{children}</TableHeader>,
	tbody: ({ children }) => <TableBody>{children}</TableBody>,
	tr: ({ children }) => <TableRow>{children}</TableRow>,
	th: ({ children, style }) => (
		<TableHead
			style={style}
			className="px-4 font-mono text-xs uppercase tracking-wider text-primary"
		>
			{children}
		</TableHead>
	),
	td: ({ children, style }) => (
		<TableCell
			style={style}
			className="px-4 py-3 align-top whitespace-normal text-foreground/80"
		>
			{children}
		</TableCell>
	),
	pre: MarkdownPre,
	code: ({ className, children, ...props }: any) => (
		<code
			className={`${className} px-1.5 py-0.5 rounded bg-foreground/10 text-primary font-semibold text-xs md:text-sm`}
			{...props}
		>
			{children}
		</code>
	),
	a: ({ href, children, ...props }) => {
		const isExternal = href?.startsWith("http");
		if (isExternal) {
			return (
				<a
					href={href}
					target="_blank"
					rel="noopener noreferrer"
					className="text-primary font-bold border-b-2 border-primary/20 hover:border-primary transition-colors"
					{...props}
				>
					{children}
				</a>
			);
		}
		if (href?.startsWith("#")) {
			return (
				<a
					href={href}
					onClick={(e) => {
						e.preventDefault();
						const id = href.replace("#", "");
						const element = document.getElementById(id);
						if (element) {
							element.scrollIntoView({
								behavior: "smooth",
								block: "center",
							});
						}
					}}
					className="text-primary font-bold border-b-2 border-primary/20 hover:border-primary transition-colors"
					{...props}
				>
					{children}
				</a>
			);
		}
		// Site-relative links to real files under public/ — slide PDFs, figures,
		// the standalone talk decks. These must stay plain anchors: <Link> would
		// push them through the router, which matches no route and renders a blank
		// page until the visitor happens to hard-reload. Routes never have a file
		// extension, so that's the discriminator.
		const path = href?.split(/[?#]/)[0] ?? "";
		if (/\.[a-z0-9]+$/i.test(path)) {
			return (
				<a
					href={href}
					target="_blank"
					rel="noopener noreferrer"
					className="text-primary font-bold border-b-2 border-primary/20 hover:border-primary transition-colors"
					{...props}
				>
					{children}
				</a>
			);
		}
		return (
			<Link
				to={href || "#"}
				className="text-primary font-bold border-b-2 border-primary/20 hover:border-primary transition-colors"
				{...props}
			>
				{children}
			</Link>
		);
	},
};

interface MarkdownPageProps {
	item: ContentMetadata;
	/** Markdown body, or null while it is still being fetched. */
	content: string | null;
	/** True when the lazy body fetch failed; renders an error state instead. */
	contentError?: boolean;
	onRetryContent?: () => void;
	fallbackExcerpt: string;
	backLink?: string;
	backLabel?: string;
	beforeArticle?: ReactNode;
}

export function MarkdownPage({
	item,
	content,
	contentError = false,
	onRetryContent,
	fallbackExcerpt,
	backLink,
	backLabel,
	beforeArticle,
}: MarkdownPageProps) {
	useDocumentMeta({
		title: `${item.title} | Dylan Skinner`,
		description: item.description || fallbackExcerpt,
		type: "article",
	});

	const location = useLocation();
	const containerRef = useRef<HTMLDivElement>(null);

	useLayoutEffect(() => {
		if (!location.hash) {
			window.scrollTo(0, 0);
		}
	}, [location.hash]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: `content` is an intentional extra dependency — the hash target only exists in the DOM once the lazily-fetched markdown body has rendered, so scrolling must be retried when it arrives.
	useLayoutEffect(() => {
		if (location.hash) {
			const id = location.hash.replace("#", "");

			const scrollToElement = () => {
				const element = document.getElementById(id);
				if (element) {
					element.scrollIntoView({ behavior: "smooth", block: "center" });
				}
			};

			// Scroll immediately, then try again after images might have loaded
			scrollToElement();
			const timeoutId = setTimeout(scrollToElement, 500);
			return () => clearTimeout(timeoutId);
		}
	}, [location.hash, content]);

	return (
		<div ref={containerRef}>
			<BlogPostLayout
				title={item.title}
				date={item.date}
				category={item.category}
				excerpt={item.description || fallbackExcerpt}
				quote={item.quote}
				quoteAuthor={item.quoteAuthor}
				backLink={backLink}
				backLabel={backLabel}
			>
				{beforeArticle}
				{contentError && (
					<Alert variant="destructive" className="not-prose">
						<AlertCircle />
						<AlertTitle>This article failed to load.</AlertTitle>
						<AlertDescription>
							Check your connection and try again.
							<Button
								variant="outline"
								size="sm"
								onClick={onRetryContent}
								className="mt-2"
							>
								Try again
							</Button>
						</AlertDescription>
					</Alert>
				)}
				{content !== null && (
					<article className="prose prose-invert max-w-none">
						<ReactMarkdown
							remarkPlugins={[
								remarkGfm,
								remarkMath,
								remarkDirective,
								remarkDirectiveTransformer,
							]}
							rehypePlugins={[rehypeRaw, rehypeKatex]}
							components={markdownComponents}
						>
							{content}
						</ReactMarkdown>
					</article>
				)}
			</BlogPostLayout>
		</div>
	);
}
