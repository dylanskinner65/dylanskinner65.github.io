import { ArrowRight, RotateCcw, Search, X } from "lucide-react";
import {
	memo,
	type ReactNode,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
	InputGroupText,
} from "@/components/ui/input-group";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
	type LatentLayout,
	type LatentSearch,
	type LatentTrajectory,
	loadLayout,
	loadSearch,
	loadTrajectory,
	type SearchResult,
} from "@/features/latent/api/data";
import { LatentSpace } from "@/features/latent/components/latent-space";
import { TopicDot } from "@/features/latent/components/topic-dot";
import { TopicIndex } from "@/features/latent/components/topic-index";
import { useAfterPress } from "@/features/latent/hooks/use-after-press";
import {
	hrefFor,
	mergeResults,
	sectionHref,
	type TitleMatch,
	titleMatcher,
} from "@/features/latent/utils/title-match";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MarkdownText } from "@/registry/markdown-text";

// Sections scoring within this much of the best match light up on the map.
const LIGHT_BAND = 0.1;
const MAX_LIT = 30;

const KIND = { blog: "Post", projects: "Project", talks: "Talk" } as const;

function highlightFor(result: SearchResult): Float32Array {
	const scores = result.sectionScores;
	const top = result.docs[0]?.score ?? 0;
	const order = Array.from(scores.keys())
		.sort((a, b) => scores[b] - scores[a])
		.slice(0, MAX_LIT);
	const w = new Float32Array(scores.length);
	for (const i of order)
		w[i] = Math.min(
			1,
			Math.max(0, (scores[i] - (top - LIGHT_BAND)) / (LIGHT_BAND / 2)),
		);
	return w;
}

/** The same light for title matches, until the model can score every section. */
function highlightTitles(layout: LatentLayout, hits: TitleMatch[]) {
	const docs = new Set(hits.map((h) => h.doc));
	return Float32Array.from(layout.chunks, (c) => (docs.has(c.doc) ? 1 : 0));
}

/** Layout and t-SNE trajectory, loaded once per session. */
export function useLatentLayout() {
	const [layout, setLayout] = useState<LatentLayout | null>(null);
	const [trajectory, setTrajectory] = useState<LatentTrajectory | null>(null);
	const [error, setError] = useState(false);
	useEffect(() => {
		let alive = true;
		Promise.all([loadLayout(), loadTrajectory()])
			.then(([l, t]) => {
				if (!alive) return;
				setLayout(l);
				setTrajectory(t);
			})
			.catch(() => alive && setError(true));
		return () => {
			alive = false;
		};
	}, []);
	return { layout, trajectory, error };
}

interface LatentExplorerProps {
	/** Classes for the map box (its size, border, background). */
	className?: string;
	/** Wheel/pinch zoom; leave off where the map sits in a scrolling page. */
	zoom?: boolean;
	/**
	 * Put search, results and a reading pane beside the map instead of over it.
	 * Clicking a dot then shows that section and its neighbours in the pane;
	 * every section is also listed there, for keyboards and screen readers.
	 */
	panel?: boolean;
	/** Overlay in the top-left corner, e.g. a title. */
	children?: ReactNode;
	/** Classes for the column the overlays sit in (to line up with the page). */
	contentClassName?: string;
	/** Classes for the 3D canvas, e.g. to keep it clear of something beside it. */
	mapClassName?: string;
}

/**
 * The latent-space map with its search box, results, topic chips and replay
 * button laid over it (or, with `panel`, beside it). Falls back to a
 * topic-grouped list without WebGL.
 */
export function LatentExplorer({
	className,
	zoom = false,
	panel = false,
	children,
	contentClassName,
	mapClassName,
}: LatentExplorerProps) {
	const navigate = useNavigate();
	const { layout, trajectory, error } = useLatentLayout();
	// Stack the homepage controls below the desktop photo breakpoint.
	// The lab always keeps its own reading pane.
	const [inline, setInline] = useState(
		() => !panel && !window.matchMedia("(min-width: 64rem)").matches,
	);
	useEffect(() => {
		if (panel) return;
		const large = window.matchMedia("(min-width: 64rem)");
		const sync = () => setInline(!large.matches);
		sync();
		large.addEventListener("change", sync);
		return () => large.removeEventListener("change", sync);
	}, [panel]);
	const [unsupported, setUnsupported] = useState(false);
	const [topic, setTopic] = useState<number | null>(null);
	const replayRef = useRef<HTMLButtonElement>(null);
	const [replayKey, setReplayKey] = useState(0);
	const [selected, setSelected] = useState<number | null>(null);
	// Whether the reader chose that section, or a result that names only a post.
	const [bySection, setBySection] = useState(true);
	const select = useCallback((chunk: number, section = true) => {
		setSelected(chunk);
		setBySection(section);
	}, []);
	const paneRef = useRef<HTMLElement>(null);
	const returnTo = useRef<HTMLButtonElement | null>(null);
	const listRef = useRef<HTMLDivElement>(null);
	const indexRef = useRef<HTMLDivElement>(null);
	const refocus = useRef(false);

	const [query, setQuery] = useState("");
	const [engine, setEngine] = useState<LatentSearch | null>(null);
	const [engineState, setEngineState] = useState<
		"idle" | "loading" | "ready" | "failed"
	>("idle");
	const term = query.trim();
	const matchTitles = useMemo(
		() => (layout ? titleMatcher(layout) : null),
		[layout],
	);
	const titles = useMemo(
		() =>
			term && matchTitles ? matchTitles(term, engineState === "failed") : [],
		[term, matchTitles, engineState],
	);
	const result = useMemo(
		() => (term && engine ? engine.search(term) : null),
		[term, engine],
	);
	const hits = useMemo(
		() => mergeResults(titles, result?.docs, engineState === "failed"),
		[titles, result, engineState],
	);
	// Enter pressed before there was anything to open.
	const [waiting, setWaiting] = useState(false);
	// Touching the index is a newer choice than that Enter. A finger that only
	// scrolls doesn't take the focus from the search box, which would cancel it.
	const forgetEnter = useCallback(() => setWaiting(false), []);
	const afterPress = useAfterPress(indexRef, forgetEnter);

	// The search model is ~4 MB, so fetch it only once someone types. After a
	// failure, the next new search tries again.
	function search(next: string) {
		setQuery(next);
		setWaiting(false);
		if (!next.trim()) return;
		if (engineState !== "idle" && (engineState !== "failed" || term)) return;
		setEngineState("loading");
		const settle = (state: "ready" | "failed") => {
			// Someone who tabbed on from the search box may be in the index
			// that the results replace.
			refocus.current = Boolean(
				indexRef.current?.contains(document.activeElement),
			);
			setEngineState(state);
		};
		loadSearch()
			// Results replace the index, so let a press on it become a click first.
			.then(
				(s) =>
					afterPress(() => {
						setEngine(s);
						settle("ready");
					}),
				() => afterPress(() => settle("failed")),
			);
	}

	useLayoutEffect(() => {
		if (!refocus.current || engineState === "loading") return;
		refocus.current = false;
		// Still there if the search found nothing, or was cleared.
		if (indexRef.current) return;
		listRef.current?.querySelector("button")?.focus();
	}, [engineState]);

	// Opening something in the index is a newer choice than a search still
	// waiting for the model, whose results would replace the index.
	function browseIndex() {
		if (term && engineState === "loading") search("");
	}

	useEffect(() => {
		if (!waiting || !layout || engineState === "loading") return;
		setWaiting(false);
		if (hits.length) navigate(hrefFor(layout, hits[0]));
	}, [waiting, layout, engineState, hits, navigate]);

	const neighbours = useMemo(() => {
		const m = new Map<number, number[]>();
		for (const [a, b] of layout?.edges ?? []) {
			m.set(a, [...(m.get(a) ?? []), b]);
			m.set(b, [...(m.get(b) ?? []), a]);
		}
		return m;
	}, [layout]);

	const highlight = useMemo(() => {
		if (panel && selected !== null && layout) {
			const w = new Float32Array(layout.chunks.length);
			for (const j of neighbours.get(selected) ?? []) w[j] = 0.6;
			w[selected] = 1;
			return w;
		}
		if (result) return highlightFor(result);
		return layout && hits.length ? highlightTitles(layout, hits) : null;
	}, [panel, selected, layout, neighbours, result, hits]);

	const onUnsupported = useCallback(() => setUnsupported(true), []);
	const open = useCallback(
		(chunk: number) => {
			if (!layout) return;
			setWaiting(false);
			if (panel || inline) select(chunk);
			else navigate(sectionHref(layout, chunk));
		},
		[layout, navigate, panel, inline, select],
	);

	function openFromList(
		chunk: number,
		button: HTMLButtonElement,
		section?: boolean,
	) {
		returnTo.current = button;
		select(chunk, section);
	}

	// Keep the source list mounted so Close can restore the exact row and
	// expanded document, even after following several neighbouring sections.
	useLayoutEffect(() => {
		const pane = paneRef.current;
		if (!pane) return;
		if (selected !== null) {
			pane.querySelector("article")?.focus({ preventScroll: true });
			if (!window.matchMedia("(min-width: 64rem)").matches) {
				pane.scrollIntoView({
					behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
						.matches
						? "auto"
						: "smooth",
				});
			}
		} else if (document.activeElement !== pane.querySelector("input")) {
			const source = returnTo.current;
			if (source?.isConnected) source.focus();
			else pane.focus({ preventScroll: true });
			returnTo.current = null;
		}
	}, [selected]);

	if (error)
		return (
			<>
				{inline && children}
				<Empty>
					<EmptyDescription>
						The map didn't load. Try reloading the page.
					</EmptyDescription>
				</Empty>
			</>
		);
	if (layout && unsupported && !panel)
		return (
			<>
				{inline && children}
				<LatentFallbackList layout={layout} />
			</>
		);

	const map = !unsupported && layout && (
		<LatentSpace
			layout={layout}
			trajectory={trajectory}
			highlight={highlight}
			focusTopic={highlight ? null : topic}
			replayKey={replayKey}
			zoom={zoom}
			onSelect={open}
			selection={panel ? "read" : inline ? "inline" : "navigate"}
			preview={inline ? selected : null}
			onUnsupported={onUnsupported}
			className={cn("absolute inset-0", mapClassName)}
		/>
	);

	const listed = !panel && hits.length > 0;
	const searchStatus = !term ? null : engineState === "loading" ? (
		<>
			<Spinner />
			{waiting
				? "opening the best match…"
				: hits.length
					? "finding related sections…"
					: "loading model…"}
		</>
	) : engineState === "failed" ? (
		hits.length ? (
			"showing title matches only"
		) : (
			"search didn’t load, pick a topic below"
		)
	) : !hits.length ? (
		"nothing close, try “PPO” or “knots”"
	) : null;

	const searchField = layout && (
		<form
			className={cn("pointer-events-auto w-full", !inline && "max-w-md")}
			onSubmit={(e) => {
				e.preventDefault();
				if (hits.length) navigate(hrefFor(layout, hits[0]));
				else if (term && engineState === "loading") setWaiting(true);
			}}
		>
			<InputGroup
				className={inline ? "h-11 rounded-lg bg-card" : "bg-background"}
			>
				<InputGroupAddon>
					{inline ? (
						<Search aria-hidden="true" />
					) : (
						<InputGroupText className="font-mono text-primary">
							/
						</InputGroupText>
					)}
				</InputGroupAddon>
				<InputGroupInput
					type="search"
					value={query}
					onChange={(e) => {
						search(e.target.value);
						returnTo.current = null;
						setSelected(null);
					}}
					onKeyDown={(e) => {
						if (e.key === "Escape") search("");
					}}
					onBlur={() => setWaiting(false)}
					placeholder={
						inline
							? "Search by meaning"
							: "search by meaning, try “clipped objective”"
					}
					aria-label="Search the map"
				/>
				{!inline && (
					<InputGroupAddon align="inline-end" className="text-xs">
						<span role="status" className="flex items-center gap-2">
							{!listed && searchStatus}
						</span>
					</InputGroupAddon>
				)}
			</InputGroup>
		</form>
	);

	const status = (
		<p
			role="status"
			className="flex items-center gap-1.5 text-sm text-muted-foreground"
		>
			{searchStatus}
		</p>
	);

	const results = layout && (
		<Card size="flush" className="pointer-events-auto min-h-60 py-1">
			<ItemGroup>
				{hits.map((hit, rank) => (
					<ResultRow
						key={hit.doc}
						layout={layout}
						doc={hit.doc}
						chunk={hit.chunk}
						section={hit.section}
						first={rank === 0}
					/>
				))}
			</ItemGroup>
			{/* No height once it is empty, so that new rows push nothing down. */}
			<div className={cn("px-3", searchStatus && "py-1.5")}>{status}</div>
		</Card>
	);

	const replay = (
		<Button
			ref={replayRef}
			type="button"
			variant={inline ? "muted" : "outline"}
			size={inline ? "sm" : "pill"}
			className={inline ? "-mr-2 min-h-11" : undefined}
			disabled={!layout}
			onClick={() => {
				if (inline) setSelected(null);
				setReplayKey((k) => k + 1);
			}}
		>
			<RotateCcw />
			{panel
				? "replay how the map formed"
				: inline
					? "Replay t-SNE"
					: "replay t-SNE"}
		</Button>
	);

	if (panel)
		return (
			<div
				className={cn(
					!unsupported &&
						"grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]",
					className,
				)}
			>
				{!unsupported && (
					<div className="relative h-[60svh] min-h-[320px] overflow-hidden rounded-xl border bg-card lg:h-[calc(100svh-22rem)] lg:min-h-[420px]">
						{map}
						<div className="absolute bottom-3 left-3">{replay}</div>
					</div>
				)}
				{layout && (
					<aside
						aria-label="Reading pane"
						tabIndex={-1}
						ref={paneRef}
						className="flex min-h-0 scroll-mt-6 flex-col gap-5 focus:not-focus-visible:outline-none lg:h-[calc(100svh-22rem)] lg:min-h-[420px]"
					>
						{searchField}
						{selected !== null && (
							<div
								key={selected}
								className="min-h-0 flex-1 overflow-y-auto lg:pr-1"
							>
								<SelectedSection
									layout={layout}
									chunk={selected}
									section={bySection}
									neighbours={nearestElsewhere(layout, selected, neighbours)}
									onSelect={select}
									onClose={() => setSelected(null)}
								/>
							</div>
						)}
						<div
							ref={listRef}
							key={hits.length ? `results-${term}` : "index"}
							hidden={selected !== null}
							className="min-h-96 flex-1 overflow-y-auto lg:min-h-0 lg:pr-1"
						>
							{hits.length ? (
								<PaneSection label={`Closest to “${term}”`}>
									<ChunkRows
										layout={layout}
										rows={hits}
										onSelect={openFromList}
									/>
								</PaneSection>
							) : (
								<div ref={indexRef}>
									<TopicIndex
										layout={layout}
										topic={topic}
										onBrowse={browseIndex}
										onSelect={openFromList}
										onTopic={
											unsupported
												? undefined
												: (t) => {
														search("");
														setTopic(t);
													}
										}
									/>
								</div>
							)}
						</div>
					</aside>
				)}
			</div>
		);

	return (
		<div className={inline ? "space-y-3" : cn("relative", className)}>
			{inline ? (
				<>
					{children}
					<div>
						<div className="flex flex-wrap items-center justify-between gap-x-2">
							<h2 className="font-serif text-xl italic tracking-tight min-[21rem]:text-2xl min-[23rem]:text-3xl">
								Map of my writing
							</h2>
							{replay}
						</div>
						<RouterLink to="/lab/latent" className="sr-only focus:not-sr-only">
							Browse all sections by topic
						</RouterLink>
						<div className="relative aspect-[10/7] w-full max-h-96">
							{map ?? (
								<div
									role="status"
									className="grid h-full place-items-center text-muted-foreground"
								>
									<Spinner />
									<span className="sr-only">Loading map</span>
								</div>
							)}
						</div>
						{selected !== null && layout ? (
							<div className="rounded-lg border bg-card p-4 wrap-anywhere">
								<SelectedSection
									layout={layout}
									chunk={selected}
									section={bySection}
									heading="h3"
									neighbours={[]}
									onSelect={select}
									onClose={() => {
										setSelected(null);
										replayRef.current?.focus();
									}}
								/>
							</div>
						) : (
							<p className="text-center text-xs text-muted-foreground">
								Drag to rotate · Tap a dot to preview a section
							</p>
						)}
					</div>
				</>
			) : (
				<>
					{map}
					{children && (
						<div className="pointer-events-none absolute inset-x-4 top-4 sm:inset-x-6 sm:top-6">
							<div className={contentClassName}>{children}</div>
						</div>
					)}
				</>
			)}

			{layout && (
				<div
					className={
						inline
							? undefined
							: "pointer-events-none absolute inset-x-3 bottom-3 sm:inset-x-6 sm:bottom-6"
					}
				>
					<div
						className={
							inline
								? "flex flex-col gap-3"
								: cn("flex flex-col gap-2", contentClassName)
						}
					>
						{/* Results sit apart from the controls, at their full height
						    from the first one, so that later ones move nothing. */}
						<div className="relative">
							{searchField}
							{inline
								? term && (
										<div className="mt-3 min-h-60">
											{listed && results}
											{!listed && status}
										</div>
									)
								: listed && (
										<div className="absolute bottom-full mb-2 w-full max-w-md">
											{results}
										</div>
									)}
						</div>
						<div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
							<ToggleGroup
								type="single"
								variant="outline"
								size="sm"
								spacing={inline ? 2 : 1}
								aria-label="Highlight a topic"
								value={topic === null ? "" : String(topic)}
								onValueChange={(v) => {
									search("");
									setSelected(null);
									setTopic(v === "" ? null : Number(v));
								}}
								className="flex-wrap"
							>
								{layout.topics.map((t, i) => (
									<ToggleGroupItem
										key={t.id}
										value={String(i)}
										className={
											inline
												? "min-h-9 h-auto max-w-full rounded-full px-2 py-1 text-xs shadow-none whitespace-normal min-[23rem]:px-2.5"
												: "h-8 rounded-full bg-background px-3 text-xs sm:h-7"
										}
									>
										<TopicDot topic={i} className="size-1.5" />
										{t.label}
									</ToggleGroupItem>
								))}
							</ToggleGroup>
							{!inline && replay}
						</div>
					</div>
				</div>
			)}
		</div>
	);
}

/** Kept between keystrokes, as parsing the maths in a title is slow. */
const ResultRow = memo(function ResultRow({
	layout,
	doc: index,
	chunk,
	section,
	first,
}: {
	layout: LatentLayout;
	doc: number;
	chunk: number;
	/** Whether to name the section and open there, not at the post's start. */
	section: boolean;
	/** The one Enter opens. */
	first: boolean;
}) {
	const doc = layout.docs[index];
	const heading = section && layout.chunks[chunk].heading;
	return (
		<Item
			asChild
			size="sm"
			className={cn(
				"flex-nowrap rounded-none px-3 py-1.5",
				first && "bg-muted/60",
			)}
		>
			<RouterLink to={hrefFor(layout, { doc: index, chunk, section })}>
				<ItemMedia>
					<TopicDot topic={doc.topic} />
				</ItemMedia>
				<ItemContent className="min-w-0">
					<ItemTitle className="block w-full truncate font-normal">
						<MarkdownText content={doc.title} />
					</ItemTitle>
				</ItemContent>
				<ItemActions className="max-w-[45%] truncate text-xs text-muted-foreground">
					<span className="truncate">
						{heading ? (
							<>
								§ <MarkdownText content={heading} />
							</>
						) : (
							doc.kind
						)}
					</span>
				</ItemActions>
			</RouterLink>
		</Item>
	);
});

/** Neighbours of a section in other posts, one (the closest-listed) per post. */
function nearestElsewhere(
	layout: LatentLayout,
	chunk: number,
	neighbours: Map<number, number[]>,
) {
	const own = layout.chunks[chunk].doc;
	const seen = new Set([own]);
	const out: number[] = [];
	for (const j of neighbours.get(chunk) ?? []) {
		const d = layout.chunks[j].doc;
		if (seen.has(d)) continue;
		seen.add(d);
		out.push(j);
	}
	return out;
}

function PaneSection({
	label,
	children,
}: {
	label: ReactNode;
	children: ReactNode;
}) {
	return (
		<section className="space-y-2">
			<h2 className="font-serif text-lg italic">{label}</h2>
			{children}
		</section>
	);
}

/** Sections as rows: topic dot, title, then the section heading in Pencil. */
function ChunkRows({
	layout,
	rows,
	onSelect,
}: {
	layout: LatentLayout;
	rows: Pick<TitleMatch, "chunk" | "section">[];
	onSelect: (
		chunk: number,
		button: HTMLButtonElement,
		section: boolean,
	) => void;
}) {
	return (
		<ul className="divide-y border-y">
			{rows.map(({ chunk: c, section }) => {
				const chunk = layout.chunks[c];
				const doc = layout.docs[chunk.doc];
				return (
					<li key={c}>
						<button
							type="button"
							onClick={(event) => onSelect(c, event.currentTarget, section)}
							className="-mx-2 flex w-[calc(100%+1rem)] items-baseline gap-2.5 rounded-md px-2 py-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
						>
							<TopicDot topic={doc.topic} className="translate-y-[-1px]" />
							<span className="min-w-0">
								<span className="block text-sm text-foreground">
									<MarkdownText content={doc.title} />
								</span>
								<span className="block text-xs text-muted-foreground">
									{KIND[doc.kind]}
									{section && chunk.heading && (
										<>
											{" · "}
											<MarkdownText content={chunk.heading} />
										</>
									)}
								</span>
							</span>
						</button>
					</li>
				);
			})}
		</ul>
	);
}

/** One section, read in place, with its nearest neighbours on the map. */
function SelectedSection({
	heading: Heading = "h2",
	layout,
	chunk,
	section,
	neighbours,
	onSelect,
	onClose,
}: {
	heading?: "h2" | "h3";
	layout: LatentLayout;
	chunk: number;
	/** Whether to name the section and open there, not at the post's start. */
	section: boolean;
	neighbours: number[];
	onSelect: (chunk: number) => void;
	onClose: () => void;
}) {
	const c = layout.chunks[chunk];
	const doc = layout.docs[c.doc];
	const name = section && c.heading;
	return (
		<div className="space-y-6">
			<article
				className="space-y-3 focus:not-focus-visible:outline-none"
				tabIndex={-1}
				aria-label={[doc.title, name].filter(Boolean).join(" · ")}
			>
				<div className="flex items-start justify-between gap-3">
					<p className="flex items-center gap-2 text-xs text-muted-foreground">
						<TopicDot topic={c.topic} />
						{KIND[doc.kind]} · {layout.topics[c.topic]?.label} ·{" "}
						<span className="font-mono">{fmtDate(doc.date)}</span>
					</p>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						onClick={onClose}
						aria-label="Close this section"
					>
						<X />
					</Button>
				</div>
				<Heading className="font-serif text-2xl italic leading-tight text-balance">
					<MarkdownText content={doc.title} />
				</Heading>
				{name && (
					<p className="text-sm text-muted-foreground">
						§ <MarkdownText content={name} />
					</p>
				)}
				<p className="text-base leading-relaxed">
					<MarkdownText content={c.snippet} />
				</p>
				<Button asChild variant="outline" size="sm">
					<RouterLink to={hrefFor(layout, { doc: c.doc, chunk, section })}>
						Read the {KIND[doc.kind].toLowerCase()}
						<ArrowRight />
					</RouterLink>
				</Button>
			</article>
			{neighbours.length > 0 && (
				<PaneSection label="Nearest on the map">
					<ChunkRows
						layout={layout}
						rows={neighbours.map((n) => ({ chunk: n, section: true }))}
						onSelect={(n) => onSelect(n)}
					/>
				</PaneSection>
			)}
		</div>
	);
}

/** Shown when WebGL is unavailable: the same content, grouped by topic. */
export function LatentFallbackList({ layout }: { layout: LatentLayout }) {
	return (
		<div className="grid gap-4 sm:grid-cols-2">
			{layout.topics.map((t, i) => (
				<Card key={t.id} size="sm">
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-lg">
							<TopicDot topic={i} />
							{t.label}
						</CardTitle>
					</CardHeader>
					<CardContent className="px-2">
						<ItemGroup>
							{layout.docs
								.filter((d) => d.topic === i)
								.map((d) => (
									<Item key={d.id} asChild size="sm" className="px-2 py-1.5">
										<RouterLink to={d.href}>
											<ItemContent>
												<ItemTitle className="font-normal">{d.title}</ItemTitle>
											</ItemContent>
										</RouterLink>
									</Item>
								))}
						</ItemGroup>
					</CardContent>
				</Card>
			))}
		</div>
	);
}
