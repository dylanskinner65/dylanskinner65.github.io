import { ChevronDown } from "lucide-react";
import React, { lazy, Suspense, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import { Link } from "react-router-dom";
import rehypeRaw from "rehype-raw";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { visit } from "unist-util-visit";
import { useTheme } from "@/components/theme-provider";
import { Card } from "@/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	oneDark,
	oneLight,
	SyntaxHighlighter,
} from "@/lib/syntax-highlighting";
import { AnimatedImage } from "@/registry/animated-image";
import type { BoostingView } from "@/registry/boosting/boosting";
import { BoostingSession } from "@/registry/boosting/session";
import { CodeTabs } from "@/registry/code-tabs";
import {
	Compare,
	type CompareKind,
	type CompareTone,
} from "@/registry/compare";
import { CopyButton } from "@/registry/copy-button";
import type { View } from "@/registry/descent/model";
import type { ForestView } from "@/registry/forest/forest";
import { ForestSession } from "@/registry/forest/session";
import type { KdeView } from "@/registry/kde/kde";
import type { LinearView } from "@/registry/linear/linear";
import { rehypeMath } from "@/registry/rehype-math";
import type { TreeView } from "@/registry/tree/tree";
import type { XGBoostView } from "@/registry/xgboost/xgboost";

const XGBoost = lazy(() => import("@/registry/xgboost/xgboost"));
const DescentFigure = lazy(() => import("@/registry/descent/descent-figure"));
const Boosting = lazy(() => import("@/registry/boosting/boosting"));
const Forest = lazy(() => import("@/registry/forest/forest"));
const Kde = lazy(() => import("@/registry/kde/kde"));
const Linear = lazy(() => import("@/registry/linear/linear"));
const Tree = lazy(() => import("@/registry/tree/tree"));

// Isolate each lazy figure so a missing bundle or a render failure leaves
// the article and its original examples available.
class FigureBoundary extends React.Component<{
	children: React.ReactNode;
	headingId?: string;
	optional?: boolean;
}> {
	state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	render() {
		if (!this.state.failed) return this.props.children;
		if (this.props.optional) return null;
		return (
			<p
				id={this.props.headingId}
				className="py-4 text-sm text-muted-foreground"
			>
				This interactive figure is unavailable. Reload the page to try again.
			</p>
		);
	}
}

// Keep hash targets in the document while the data and plots load.
const kdeLayout = {
	index: { id: undefined, height: "h-28 md:h-32" },
	histogram: { id: "figure-1", height: "h-[35rem] md:h-[37rem]" },
	build: { id: "figure-2", height: "h-[35rem] md:h-[37rem]" },
	bandwidth: { id: "figure-3", height: "h-[43rem] md:h-[41rem]" },
} satisfies Record<KdeView, { id?: string; height: string }>;

// The heading inside a figure names it, so the fallback message keeps its id.
function LazyFigure({
	view,
	id,
	height,
	children,
}: {
	view: string;
	id?: string;
	height: string;
	children: React.ReactNode;
}) {
	return (
		<Suspense
			fallback={
				<div
					className={`${height} animate-pulse bg-muted motion-reduce:animate-none`}
					role="status"
				>
					<span className="sr-only">Loading interactive figure</span>
				</div>
			}
		>
			<FigureBoundary
				key={view}
				optional={view === "index"}
				headingId={id ? `${id}-heading` : undefined}
			>
				{children}
			</FigureBoundary>
		</Suspense>
	);
}

function NumberedFigure({
	id,
	children,
}: {
	id: string;
	children: React.ReactNode;
}) {
	return (
		<figure
			id={id}
			data-scroll="start"
			aria-labelledby={`${id}-heading`}
			tabIndex={-1}
			className="@container scroll-mt-4 border-y pb-4 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-ring"
		>
			{children}
		</figure>
	);
}

// Reserve slightly less than the final height so font swaps on a cold
// WebKit load keep the linked heading below the top of the viewport.
const xgboostLayout = {
	index: { id: undefined, height: "h-[6.375rem] md:h-[7.5rem]" },
	newton: {
		id: "figure-1",
		height: "h-[37rem] max-[350px]:h-[38rem] md:h-[39rem] lg:h-[37.5rem]",
	},
	taylor: {
		id: "figure-2",
		height: "h-[42rem] max-[350px]:h-[43.5rem] lg:h-[41.5rem]",
	},
	leaf: {
		id: "figure-3",
		height: "h-[45rem] max-[375px]:h-[46rem] md:h-[46rem] lg:h-[44.5rem]",
	},
	gain: { id: "figure-4", height: "h-[97.5rem] lg:h-[94rem]" },
	faces: { id: "figure-5", height: "h-[51rem] sm:h-[42rem]" },
} satisfies Record<XGBoostView, { id?: string; height: string }>;

function XGBoostBlock({ view }: { view?: XGBoostView }) {
	if (!view || !Object.hasOwn(xgboostLayout, view)) return null;
	const { id, height } = xgboostLayout[view];
	const content = (
		<LazyFigure view={view} id={id} height={height}>
			<XGBoost view={view} />
		</LazyFigure>
	);
	return id ? <NumberedFigure id={id}>{content}</NumberedFigure> : content;
}

const boostingLayout = {
	index: { id: undefined, height: "h-24 md:h-32" },
	residuals: { id: "figure-1", height: "h-[40rem] md:h-[39.5rem]" },
	ensemble: { id: "figure-2", height: "h-[41rem] md:h-[39.25rem]" },
	rate: { id: "figure-3", height: "h-[43.5rem] md:h-[43.25rem]" },
	weights: { id: "figure-4", height: "h-[38.5rem] md:h-[37rem]" },
	faces: { id: "figure-5", height: "h-[40.5rem] md:h-[34.75rem]" },
} satisfies Record<BoostingView, { id?: string; height: string }>;

function BoostingBlock({ view }: { view?: BoostingView }) {
	if (!view || !Object.hasOwn(boostingLayout, view)) return null;
	const { id, height } = boostingLayout[view];
	const content = (
		<LazyFigure view={view} id={id} height={height}>
			<Boosting view={view} />
		</LazyFigure>
	);
	return id ? <NumberedFigure id={id}>{content}</NumberedFigure> : content;
}

const forestLayout = {
	index: { id: undefined, height: "h-24 md:h-32" },
	sample: {
		id: "figure-1",
		height: "h-[38rem] md:h-[35.75rem] lg:h-[34.5rem]",
	},
	grow: { id: "figure-2", height: "h-[40.5rem] md:h-[38.75rem]" },
	vote: { id: "figure-3", height: "h-[35.5rem] md:h-[36rem]" },
	oob: { id: "figure-4", height: "h-[36rem] md:h-[36.5rem] lg:h-[35rem]" },
	digits: { id: "figure-5", height: "h-[38rem] md:h-[37.5rem] lg:h-[36rem]" },
} satisfies Record<ForestView, { id?: string; height: string }>;

function ForestBlock({ view }: { view?: ForestView }) {
	if (!view || !Object.hasOwn(forestLayout, view)) return null;
	const { id, height } = forestLayout[view];
	const content = (
		<LazyFigure view={view} id={id} height={height}>
			<Forest view={view} />
		</LazyFigure>
	);
	return id ? <NumberedFigure id={id}>{content}</NumberedFigure> : content;
}

function KdeBlock({ view }: { view?: KdeView }) {
	if (!view || !Object.hasOwn(kdeLayout, view)) return null;
	const { id, height } = kdeLayout[view];
	const content = (
		<LazyFigure view={view} id={id} height={height}>
			<Kde view={view} />
		</LazyFigure>
	);
	return id ? <NumberedFigure id={id}>{content}</NumberedFigure> : content;
}

const linearLayout = {
	index: { id: undefined, height: "h-[6.375rem] md:h-[7.375rem]" },
	fit: {
		id: "figure-1",
		height: "h-[45.5rem] max-[374px]:h-[46.75rem] md:h-[47rem] lg:h-[45.75rem]",
	},
	residuals: {
		id: "figure-2",
		height: "h-[45rem] max-[340px]:h-[46.25rem] md:h-[48rem]",
	},
	solvers: {
		id: "figure-3",
		height: "h-[41.5rem] max-[374px]:h-[43rem] md:h-[44.5rem]",
	},
	geometry: {
		id: "figure-4",
		height: "h-[51rem] max-[374px]:h-[48.5rem] sm:h-[41.5rem] lg:h-[47rem]",
	},
	paths: { id: "figure-5", height: "h-[45rem] md:h-[48rem]" },
} satisfies Record<LinearView, { id?: string; height: string }>;

function LinearBlock({ view }: { view?: LinearView }) {
	if (!view || !Object.hasOwn(linearLayout, view)) return null;
	const { id, height } = linearLayout[view];
	const content = (
		<LazyFigure view={view} id={id} height={height}>
			<Linear view={view} />
		</LazyFigure>
	);
	return id ? <NumberedFigure id={id}>{content}</NumberedFigure> : content;
}

const treeLayout = {
	index: { id: undefined, height: "h-28 md:h-32" },
	"patient-1": { id: undefined, height: "h-56" },
	"patient-2": { id: undefined, height: "h-48" },
	"patient-3": { id: undefined, height: "h-48" },
	sort: { id: undefined, height: "h-[26rem] md:h-[22.5rem]" },
	male: { id: undefined, height: "h-56" },
	smokes: { id: undefined, height: "h-56" },
	exercises: { id: undefined, height: "h-56" },
	gini: { id: "figure-1", height: "h-[40.5rem] md:h-[36rem]" },
	"first-split": { id: undefined, height: "h-40" },
	"second-male": { id: undefined, height: "h-72" },
	"second-smokes": { id: undefined, height: "h-72" },
	"second-exercises": { id: undefined, height: "h-72" },
	final: { id: undefined, height: "h-[16.5rem]" },
	trace: { id: "figure-2", height: "h-[38.5rem] md:h-[37.25rem]" },
	overfit: { id: "figure-3", height: "h-[40rem] md:h-[38rem]" },
} satisfies Record<TreeView, { id?: string; height: string }>;

function TreeBlock({ view }: { view?: TreeView }) {
	if (!view || !Object.hasOwn(treeLayout, view)) return null;
	const { id, height } = treeLayout[view];
	const content = (
		<LazyFigure view={view} id={id} height={height}>
			<Tree view={view} />
		</LazyFigure>
	);
	if (id) return <NumberedFigure id={id}>{content}</NumberedFigure>;
	if (view === "index") return content;
	// Diagrams between paragraphs stay within the reading column.
	return (
		<figure className="mx-auto w-full max-w-[64ch] tabular-nums">
			<div className="@container text-sm">{content}</div>
		</figure>
	);
}

// Reserve the plot, controls and caption while the figure chunk loads.
const figureHeight: Record<View, string> = {
	surface: "h-[35rem] sm:h-[37.25rem]",
	momentum: "h-[36.5rem] sm:h-[38rem] lg:h-[36.75rem]",
	compare: "h-[55rem] sm:h-[56rem] lg:h-[52.75rem]",
};

interface DisclosureProps {
	summary?: string;
	children?: React.ReactNode;
}

function Disclosure({ summary, children }: DisclosureProps) {
	// Keep the original GIFs and syntax highlighters off the initial load.
	const [open, setOpen] = useState(false);
	return (
		<details
			className="group rounded-lg border"
			onToggle={(event) => setOpen(event.currentTarget.open)}
		>
			<summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-4 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
				{summary}
				<ChevronDown
					aria-hidden="true"
					className="size-4 shrink-0 text-muted-foreground group-open:rotate-180"
				/>
			</summary>
			{open && (
				<div className="border-t [&>.not-prose]:my-0 [&>figure]:p-3">
					{children}
				</div>
			)}
		</details>
	);
}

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
		<Card size="flush" className="not-prose my-12 w-full">
			<div className="flex items-center justify-between border-b bg-muted/50 py-1.5 pr-1.5 pl-4">
				<span className="font-mono text-xs text-muted-foreground">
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
	notebook?: string;
	children?: React.ReactNode;
	paramkey?: string;
	wrap?: string;
	docstring?: string;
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
	xgboost: React.FC<{ view?: XGBoostView }>;
	boosting: React.FC<{ view?: BoostingView }>;
	forest: React.FC<{ view?: ForestView }>;
	kde: React.FC<{ view?: KdeView }>;
	linear: React.FC<{ view?: LinearView }>;
	tree: React.FC<{ view?: TreeView }>;
	descent: React.FC<{ view?: View }>;
	disclosure: React.FC<DisclosureProps>;
	"code-tabs": React.FC<CodeTabsDirectiveProps>;
	compare: React.FC<CompareDirectiveProps>;
} = {
	xgboost: XGBoostBlock,
	boosting: BoostingBlock,
	forest: ForestBlock,
	kde: KdeBlock,
	linear: LinearBlock,
	tree: TreeBlock,
	disclosure: Disclosure,
	descent: ({ view }) =>
		view && ["surface", "momentum", "compare"].includes(view) ? (
			<Suspense
				fallback={
					<figure
						className={`${figureHeight[view]} animate-pulse bg-muted motion-reduce:animate-none`}
						aria-label="Loading interactive figure"
					/>
				}
			>
				<FigureBoundary key={view}>
					<DescentFigure view={view} />
				</FigureBoundary>
			</Suspense>
		) : null,
	"code-tabs": ({ children, paramkey, wrap, notebook, docstring }) => {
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
		return (
			<CodeTabs
				blocks={blocks}
				paramKey={paramkey || "lang"}
				wrap={wrap === "true"}
				notebook={notebook === "true"}
				foldDocstring={docstring === "fold"}
			/>
		);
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
	h2: ({ children }) => <h2 className="mt-6 text-3xl italic">{children}</h2>,
	h3: ({ children }) => <h3 className="mt-4 text-2xl italic">{children}</h3>,
	h4: ({ children }) => <h4 className="mt-3 text-xl italic">{children}</h4>,
	h5: ({ children }) => <h5 className="mt-2 font-medium">{children}</h5>,
	figure: ({ children }) => (
		<figure className="mx-auto w-full max-w-3xl space-y-4">{children}</figure>
	),
	figcaption: ({ children }) => (
		<figcaption className="mx-auto max-w-[64ch] text-center text-sm italic leading-relaxed text-muted-foreground">
			{children}
		</figcaption>
	),
	blockquote: ({ children }) => (
		<blockquote className="space-y-3 bg-accent px-5 py-4 text-accent-foreground">
			{children}
		</blockquote>
	),
	ol: ({ children }) => (
		<ol className="list-decimal list-outside space-y-3 pl-6">{children}</ol>
	),
	ul: ({ children }) => (
		<ul className="list-disc list-outside space-y-2 pl-6">{children}</ul>
	),
	li: ({ children }) => (
		<li className="text-foreground leading-relaxed pl-2 marker:text-primary marker:font-bold">
			{children}
		</li>
	),
	img: ({ src, alt, id, title }) =>
		src?.endsWith(".gif") && id === "vector-field" ? (
			<AnimatedImage src={src} alt={alt ?? ""} />
		) : (
			<img
				src={src}
				alt={alt}
				id={id}
				title={title}
				className="mx-auto h-auto w-full max-w-3xl"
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
			className="px-2 py-2 text-sm font-medium whitespace-normal text-foreground sm:px-4"
		>
			{children}
		</TableHead>
	),
	td: ({ children, style }) => (
		<TableCell
			style={style}
			className="px-2 py-3 align-top whitespace-normal text-foreground/80 sm:px-4"
		>
			{children}
		</TableCell>
	),
	pre: MarkdownPre,
	code: ({ className = "", children, node: _node, ...props }) => (
		<code
			className={`${className} px-1.5 py-0.5 rounded bg-muted text-primary font-semibold text-xs md:text-sm`}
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

/**
 * A markdown article: GitHub-flavoured markdown, KaTeX maths, raw HTML, and
 * the :::code-tabs and :::compare directives. Styling follows DESIGN.md
 * (upright body text, maths in the text colour).
 */
export function Prose({ content }: { content: string }) {
	const hasForest = content.includes(":::forest");
	const hasBoosting = content.includes(":::boosting");
	// Fit the out-of-bag equation in a 320px viewport without horizontal scrolling.
	const article = (
		<div
			className={
				content.includes(":::xgboost")
					? "prose xgboost-article"
					: hasBoosting
						? "prose boosting-article"
						: hasForest
							? "prose max-[360px]:[&>.katex-display]:text-sm"
							: "prose"
			}
		>
			<ReactMarkdown
				remarkPlugins={[
					remarkGfm,
					remarkMath,
					remarkDirective,
					remarkDirectiveTransformer,
				]}
				rehypePlugins={[rehypeRaw, rehypeMath]}
				components={markdownComponents}
			>
				{content}
			</ReactMarkdown>
		</div>
	);
	if (hasBoosting) return <BoostingSession>{article}</BoostingSession>;
	return hasForest ? <ForestSession>{article}</ForestSession> : article;
}
