import { ChevronDown } from "lucide-react";
import React, { lazy, memo, Suspense, useState } from "react";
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
import type { AnovaView } from "@/registry/anova/anova";
import { AnovaSession } from "@/registry/anova/session";
import type { BoostingView } from "@/registry/boosting/boosting";
import { BoostingSession } from "@/registry/boosting/session";
import { CodeTabs } from "@/registry/code-tabs";
import {
	Compare,
	type CompareKind,
	type CompareTone,
} from "@/registry/compare";
import type { ConvexView } from "@/registry/convex/convex";
import { CopyButton } from "@/registry/copy-button";
import type { CriteriaView } from "@/registry/criteria/criteria";
import type { View as DescentView } from "@/registry/descent/model";
import type { ForestView } from "@/registry/forest/forest";
import { ForestSession } from "@/registry/forest/session";
import type { KdeView } from "@/registry/kde/kde";
import type { LinearView } from "@/registry/linear/linear";
import type { MleView } from "@/registry/mle/mle";
import type { OptimizationView } from "@/registry/optimization/optimization";
import { rehypeMath } from "@/registry/rehype-math";
import type { SelectionView } from "@/registry/selection/selection";
import type { SpiralView } from "@/registry/spiral/spiral";
import type { TreeView } from "@/registry/tree/tree";
import type { XGBoostView } from "@/registry/xgboost/xgboost";

const XGBoost = lazy(() => import("@/registry/xgboost/xgboost"));
const DescentFigure = lazy(() => import("@/registry/descent/descent-figure"));
const Boosting = lazy(() => import("@/registry/boosting/boosting"));
const Forest = lazy(() => import("@/registry/forest/forest"));
const Kde = lazy(() => import("@/registry/kde/kde"));
const Linear = lazy(() => import("@/registry/linear/linear"));
const Anova = lazy(() => import("@/registry/anova/anova"));
const Mle = lazy(() => import("@/registry/mle/mle"));
const Optimization = lazy(() => import("@/registry/optimization/optimization"));
const Convex = lazy(() => import("@/registry/convex/convex"));
const Criteria = lazy(() => import("@/registry/criteria/criteria"));
const Selection = lazy(() => import("@/registry/selection/selection"));
const Spiral = lazy(() => import("@/registry/spiral/spiral"));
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

type Layout<View extends string> = Record<
	View,
	{ id?: string; height: string; inline?: boolean }
>;

/**
 * The directive for one article's figures. `layout` lists every view with the
 * height to reserve while it loads, and an id if readers can jump to it.
 */
function figureBlock<View extends string>(
	Figure: React.ComponentType<{ view: View }>,
	layout: Layout<View>,
) {
	return function FigureBlock({ view }: { view?: View }) {
		if (!view || !Object.hasOwn(layout, view)) return null;
		const { id, height, inline } = layout[view];
		const content = (
			<LazyFigure view={view} id={id} height={height}>
				<Figure view={view} />
			</LazyFigure>
		);
		if (id) return <NumberedFigure id={id}>{content}</NumberedFigure>;
		if (!inline) return content;
		// Diagrams between paragraphs stay within the reading column.
		return (
			<figure className="mx-auto w-full max-w-[64ch] tabular-nums">
				<div className="@container text-sm">{content}</div>
			</figure>
		);
	};
}

// Each height is slightly less than the final one, so font swaps on a cold
// WebKit load keep the linked heading below the top of the viewport.
const DescentBlock = figureBlock<DescentView>(DescentFigure, {
	surface: { id: "figure-1", height: "h-[40.5rem] sm:h-[44rem]" },
	momentum: {
		id: "figure-2",
		height: "h-[40rem] sm:h-[42rem] lg:h-[40.25rem]",
	},
	compare: {
		id: "figure-3",
		height: "h-[57.25rem] sm:h-[58.5rem] lg:h-[57rem]",
	},
});

const KdeBlock = figureBlock<KdeView>(Kde, {
	index: { height: "h-[6.5rem] md:h-[7.5rem]" },
	histogram: {
		id: "figure-1",
		height: "h-[37.25rem] max-[374px]:h-[40rem] lg:h-[34.25rem]",
	},
	build: {
		id: "figure-2",
		height: "h-[34.25rem] md:h-[35.25rem] lg:h-[33.75rem]",
	},
	bandwidth: { id: "figure-3", height: "h-[43rem] md:h-[40rem]" },
});

const TreeBlock = figureBlock<TreeView>(Tree, {
	index: { height: "h-[6.5rem] md:h-[7.5rem]" },
	"patient-1": { inline: true, height: "h-[14.5rem]" },
	"patient-2": { inline: true, height: "h-[11.25rem]" },
	"patient-3": { inline: true, height: "h-[11.25rem]" },
	sort: { inline: true, height: "h-[25.75rem] sm:h-[24.5rem] lg:h-[22.25rem]" },
	male: { inline: true, height: "h-[13.25rem]" },
	smokes: { inline: true, height: "h-[13.25rem]" },
	exercises: { inline: true, height: "h-[13.25rem]" },
	gini: { id: "figure-1", height: "h-[48rem] sm:h-[49.25rem]" },
	"first-split": { inline: true, height: "h-[9.75rem]" },
	"second-male": { inline: true, height: "h-[17.25rem]" },
	"second-smokes": { inline: true, height: "h-[17.25rem]" },
	"second-exercises": { inline: true, height: "h-[17.25rem]" },
	final: { inline: true, height: "h-[16.25rem]" },
	trace: { id: "figure-2", height: "h-[37.75rem] sm:h-[36.75rem]" },
	overfit: {
		id: "figure-3",
		height: "h-[42rem] sm:h-[44.25rem] lg:h-[41.75rem]",
	},
});

const ForestBlock = figureBlock<ForestView>(Forest, {
	index: { height: "h-[6.25rem] md:h-[7.25rem]" },
	sample: {
		id: "figure-1",
		height: "h-[37.5rem] sm:h-[36.25rem] lg:h-[35rem]",
	},
	grow: { id: "figure-2", height: "h-[40.75rem] sm:h-[39rem]" },
	vote: { id: "figure-3", height: "h-[38.5rem]" },
	oob: { id: "figure-4", height: "h-[36rem] lg:h-[35rem]" },
	digits: { id: "figure-5", height: "h-[37.5rem] lg:h-[35.75rem]" },
});

const BoostingBlock = figureBlock<BoostingView>(Boosting, {
	index: { height: "h-[6.25rem] md:h-[7.25rem]" },
	residuals: { id: "figure-1", height: "h-[39rem]" },
	ensemble: { id: "figure-2", height: "h-[40.5rem] lg:h-[39.25rem]" },
	rate: { id: "figure-3", height: "h-[43.25rem]" },
	weights: { id: "figure-4", height: "h-[38rem] lg:h-[36.5rem]" },
	faces: { id: "figure-5", height: "h-[39.75rem] sm:h-[33rem] lg:h-[34rem]" },
});

const XGBoostBlock = figureBlock<XGBoostView>(XGBoost, {
	index: { height: "h-[6.25rem] md:h-[7.25rem]" },
	newton: {
		id: "figure-1",
		height: "h-[37.75rem] max-[350px]:h-[39rem] sm:h-[39.25rem] lg:h-[38rem]",
	},
	taylor: { id: "figure-2", height: "h-[41.75rem] max-[350px]:h-[43rem]" },
	leaf: { id: "figure-3", height: "h-[44.75rem] sm:h-[46rem] lg:h-[44.75rem]" },
	gain: {
		id: "figure-4",
		height:
			"h-[97.25rem] max-[350px]:h-[100rem] sm:h-[94.75rem] lg:h-[92.5rem]",
	},
	faces: { id: "figure-5", height: "h-[49.5rem] sm:h-[40rem] lg:h-[41.5rem]" },
});

const LinearBlock = figureBlock<LinearView>(Linear, {
	index: { height: "h-[6.375rem] md:h-[7.375rem]" },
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
});

const AnovaBlock = figureBlock<AnovaView>(Anova, {
	index: { height: "h-24 md:h-28" },
	trees: { id: "figure-1", height: "h-[33rem]" },
	spread: { id: "figure-2", height: "h-[43rem]" },
	stack: { id: "figure-3", height: "h-[41rem]" },
	table: { id: "figure-4", height: "h-[46rem]" },
	test: { id: "figure-5", height: "h-[42rem]" },
});

const MleBlock = figureBlock<MleView>(Mle, {
	index: { height: "h-24 md:h-28" },
	compare: { id: "figure-1", height: "h-[36rem] md:h-[33rem]" },
	factors: { inline: true, height: "h-[19rem] md:h-[21rem]" },
	curve: { id: "figure-2", height: "h-[39rem]" },
	slope: { id: "figure-3", height: "h-[37rem] md:h-[39rem]" },
	logs: { id: "figure-4", height: "h-[42rem] md:h-[44rem]" },
	sample: { id: "figure-5", height: "h-[42rem] md:h-[45rem]" },
	challenge: { inline: true, height: "h-[13rem] md:h-[12rem]" },
});
const OptimizationBlock = figureBlock<OptimizationView>(Optimization, {
	index: { height: "h-[6.25rem] md:h-[7.25rem]" },
	minima: { id: "figure-1", height: "h-[40rem] sm:h-[42rem]" },
	direction: {
		id: "figure-2",
		height: "h-[53.5rem] sm:h-[36.25rem] md:h-[39.75rem]",
	},
	stationary: {
		id: "figure-3",
		height: "h-[40.75rem] sm:h-[44.5rem] lg:h-[43.25rem]",
	},
	hessian: { id: "figure-4", height: "h-[44.75rem] sm:h-[48.75rem]" },
	valley: { id: "figure-5", height: "h-[47.5rem] sm:h-[50rem]" },
});
const ConvexBlock = figureBlock<ConvexView>(Convex, {
	index: { height: "h-24 md:h-28" },
	deliver: { id: "figure-1", height: "h-[42rem] md:h-[45rem]" },
	region: { id: "figure-2", height: "h-[36rem] md:h-[40rem]" },
	minimum: { id: "figure-3", height: "h-[40rem] md:h-[44rem]" },
	convexity: { id: "figure-4", height: "h-[47rem] md:h-[34rem]" },
	matrix: { id: "figure-5", height: "h-[55rem] md:h-[56rem]" },
	flow: { id: "figure-6", height: "h-[42rem] md:h-[45rem]" },
	tie: { id: "figure-7", height: "h-[36rem] md:h-[37rem]" },
	capacity: { id: "figure-8", height: "h-[42rem] md:h-[44rem]" },
});
const CriteriaBlock = figureBlock<CriteriaView>(Criteria, {
	index: { height: "h-[6.75rem] md:h-32" },
	fit: { id: "figure-1", height: "h-[42.5rem] md:h-[44.5rem]" },
	penalties: { id: "figure-2", height: "h-[46rem] md:h-[41.5rem]" },
	sample: { inline: true, height: "h-[25rem] md:h-[21rem]" },
	scores: { inline: true, height: "h-20" },
	housing: {
		id: "figure-3",
		height: "h-[54.5rem] max-[350px]:h-[56rem] md:h-[49.5rem]",
	},
});
const SelectionBlock = figureBlock<SelectionView>(Selection, {
	index: { height: "h-24 md:h-28" },
	explore: {
		id: "figure-1",
		height: "h-[40rem] max-[350px]:h-[41rem] md:h-[42rem]",
	},
	stepwise: {
		id: "figure-2",
		height: "h-[41rem] max-[350px]:h-[42rem] md:h-[41.5rem]",
	},
	lasso: { id: "figure-3", height: "h-[37rem] md:h-[38rem]" },
	compare: {
		id: "figure-4",
		height: "h-[42rem] max-[350px]:h-[43rem] md:h-[42.5rem]",
	},
});
const SpiralBlock = figureBlock<SpiralView>(Spiral, {
	primes: {
		id: "figure-1",
		height: "h-[44.75rem] sm:h-[51.75rem] md:h-[54.75rem] lg:h-[57.25rem]",
	},
});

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
	anova: React.FC<{ view?: AnovaView }>;
	mle: React.FC<{ view?: MleView }>;
	optimization: React.FC<{ view?: OptimizationView }>;
	convex: React.FC<{ view?: ConvexView }>;
	criteria: React.FC<{ view?: CriteriaView }>;
	selection: React.FC<{ view?: SelectionView }>;
	spiral: React.FC<{ view?: SpiralView }>;
	tree: React.FC<{ view?: TreeView }>;
	descent: React.FC<{ view?: DescentView }>;
	disclosure: React.FC<DisclosureProps>;
	"code-tabs": React.FC<CodeTabsDirectiveProps>;
	compare: React.FC<CompareDirectiveProps>;
} = {
	xgboost: XGBoostBlock,
	boosting: BoostingBlock,
	forest: ForestBlock,
	kde: KdeBlock,
	linear: LinearBlock,
	convex: ConvexBlock,
	criteria: CriteriaBlock,
	anova: AnovaBlock,
	mle: MleBlock,
	optimization: OptimizationBlock,
	selection: SelectionBlock,
	spiral: SpiralBlock,
	tree: TreeBlock,
	disclosure: Disclosure,
	descent: DescentBlock,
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
	ol: ({ children, start }) => (
		<ol start={start} className="list-decimal list-outside space-y-3 pl-6">
			{children}
		</ol>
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
		// An anchor with no address only marks a place, so it can't be a tab stop.
		if (!href) return <a {...props}>{children}</a>;
		// The router handles these: src/app/reading-position.tsx.
		if (href.startsWith("#")) {
			return (
				<a
					href={href}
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
		const path = href.split(/[?#]/)[0];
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
				to={href}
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
 *
 * Every link to a section or figure changes the address,
 * which renders the page again, and the jump waits for that. Turning a long
 * post's Markdown, maths and code into elements takes long enough to notice, so
 * only do it again for different text.
 */
export const Prose = memo(function Prose({ content }: { content: string }) {
	const hasAnova = content.includes(":::anova");
	const hasForest = content.includes(":::forest");
	const hasBoosting = content.includes(":::boosting");
	// Fit the out-of-bag, KL and argmin equations on narrow phone screens.
	const article = (
		<div
			className={
				hasAnova
					? "prose anova-article"
					: content.includes(":::selection")
						? "prose max-[380px]:[&_td]:px-1 max-[380px]:[&_th]:px-1 max-[380px]:[&_td]:text-xs max-[380px]:[&_th]:text-xs"
						: content.includes(":::xgboost")
							? "prose xgboost-article"
							: hasBoosting
								? "prose boosting-article"
								: hasForest ||
										content.includes(":::criteria") ||
										content.includes(":::convex") ||
										content.includes(":::mle")
									? "prose max-[360px]:[&>.katex-display]:text-sm"
									: content.includes(":::optimization")
										? "prose max-[360px]:[&>.katex-display]:text-xs"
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
	if (hasAnova) return <AnovaSession>{article}</AnovaSession>;
	if (hasBoosting) return <BoostingSession>{article}</BoostingSession>;
	return hasForest ? <ForestSession>{article}</ForestSession> : article;
});
