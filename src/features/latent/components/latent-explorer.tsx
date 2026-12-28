import { ArrowRight, RotateCcw, Search, X } from "lucide-react";
import {
	memo,
	type ReactNode,
	type Ref,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
	type Arrival,
	useLabEntry,
} from "@/features/latent/hooks/use-lab-entry";
import {
	EMPTY,
	entryState,
	findSection,
	labPath,
	SEARCH_BOX,
	searchLink,
	sectionLink,
} from "@/features/latent/utils/lab-entry";
import {
	hrefFor,
	mergeResults,
	sectionHref,
	type TitleMatch,
	titleMatcher,
} from "@/features/latent/utils/title-match";
import { fmtDate } from "@/lib/format";
import { onScreen } from "@/lib/reading-position";
import { cn } from "@/lib/utils";
import { CopyButton } from "@/registry/copy-button";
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

/** Focuses a control the reader left, scrolling only if it is out of view. */
function returnTo(control: HTMLElement, list: HTMLElement | null) {
	control.focus({ preventScroll: true });
	if (list?.contains(control)) {
		const row = control.getBoundingClientRect();
		const box = list.getBoundingClientRect();
		if (row.top < box.top || row.bottom > box.bottom)
			list.scrollTop += row.top - box.top - (box.height - row.height) / 2;
	}
	// ReadingPosition puts the page's own scroll back before the next frame.
	requestAnimationFrame(() => {
		if (onScreen(control)) return;
		// It may also have found a link the reader followed later.
		if (document.activeElement?.matches("a[href]")) return;
		control.focus({ preventScroll: true });
		control.scrollIntoView({ block: "center", behavior: "instant" });
	});
}

/**
 * Where the focus goes when no row was pressed. On a short phone a dot is
 * tapped with the pane below the screen, and Close returns to that view.
 */
export const focusVisible = (...places: (HTMLElement | null)[]) =>
	places
		.find((place) => place && onScreen(place))
		?.focus({ preventScroll: true });

/** Input that means the reader has moved on from a page still loading. */
const INPUT = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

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
	const {
		entry,
		arrival,
		keep,
		note,
		open: openEntry,
		close,
	} = useLabEntry(panel);
	const { query } = entry;
	const topicAt = layout?.topics.findIndex((t) => t.id === entry.topic) ?? -1;
	const topic = topicAt < 0 ? null : topicAt;
	const place = useMemo(
		() => (layout && entry.section ? findSection(layout, entry.section) : null),
		[layout, entry.section],
	);
	const selected = place?.chunk ?? null;
	// A link or a history entry can outlive the section it names.
	const missing = panel && place !== null && selected === null;
	const replayRef = useRef<HTMLButtonElement>(null);
	const [replayKey, setReplayKey] = useState(0);
	const paneRef = useRef<HTMLElement>(null);
	const mapRef = useRef<HTMLElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const listRef = useRef<HTMLDivElement>(null);
	const indexRef = useRef<HTMLDivElement>(null);
	const refocus = useRef(false);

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
	// Enter pressed before there was anything to open. It belongs to the entry
	// it was pressed in, so Back takes it back.
	const [waitingIn, setWaitingIn] = useState<Arrival | null>(null);
	const waiting = waitingIn === arrival;
	// Touching the index is a newer choice than that Enter. A finger that only
	// scrolls doesn't take the focus from the search box, which would cancel it.
	const forgetEnter = useCallback(() => setWaitingIn(null), []);
	const afterPress = useAfterPress(indexRef, forgetEnter);

	function search(next: string, change: Partial<typeof entry> = {}) {
		keep({ query: next, shared: false, focus: null, ...change });
		setWaitingIn(null);
		// After a failure, the next new search tries again.
		if (next.trim() && (engineState === "idle" || !term)) loadModel();
	}

	// The search model is ~4 MB, so fetch it only once someone types, or comes
	// back to a search.
	function loadModel() {
		if (engineState === "loading" || engineState === "ready") return;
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

	// biome-ignore lint/correctness/useExhaustiveDependencies: once per arrival
	useEffect(() => {
		if (term) loadModel();
	}, [arrival]);

	useLayoutEffect(() => {
		if (!refocus.current || engineState === "loading") return;
		refocus.current = false;
		// Still there if the search found nothing, or was cleared.
		if (indexRef.current) return;
		listRef.current?.querySelector<HTMLElement>("li button")?.focus();
	}, [engineState]);

	// Opening something in the index is a newer choice than a search still
	// waiting for the model, whose results would replace the index.
	function browseIndex() {
		if (term && engineState === "loading") search("");
	}

	/** Leaves for a post from the search box, which Back returns to. */
	function openPost(href: string) {
		note({ focus: SEARCH_BOX });
		navigate(href);
	}

	// biome-ignore lint/correctness/useExhaustiveDependencies: openPost only reads refs
	useEffect(() => {
		if (!waiting || !layout || engineState === "loading") return;
		setWaitingIn(null);
		if (hits.length) openPost(hrefFor(layout, hits[0]));
	}, [waiting, layout, engineState, hits]);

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
	// The map reads this through a ref, so it can be new on every render.
	function open(chunk: number) {
		if (!layout) return;
		setWaitingIn(null);
		if (panel) openSection(chunk);
		else if (inline) keep({ section: layout.chunks[chunk].id, named: true });
		else navigate(sectionHref(layout, chunk));
	}

	function openSection(chunk: number, section = true, fromList = false) {
		if (!layout) return;
		const { id } = layout.chunks[chunk];
		openEntry(selected !== null, id, section, fromList ? id : null);
	}
	const openFromList = (chunk: number, section?: boolean) =>
		openSection(chunk, section, true);

	const rowOf = useCallback(
		(id: string) =>
			[
				...(listRef.current?.querySelectorAll<HTMLElement>("[data-section]") ??
					[]),
			].find((row) => row.dataset.section === id),
		[],
	);

	/** The last arrival whose focus is settled. */
	const settled = useRef<Arrival | null>(null);
	const wasOpen = useRef(false);

	// Someone who scrolls or types while the page loads has moved on.
	// biome-ignore lint/correctness/useExhaustiveDependencies: note only reads refs
	useEffect(() => {
		const settle = () => {
			settled.current = arrival;
		};
		const options = { capture: true, passive: true };
		for (const type of INPUT) window.addEventListener(type, settle, options);
		// ReadingPosition returns to a link that was followed, so forget the row.
		// This also saves a word typed just before the click.
		const follow = ({ target }: MouseEvent) => {
			if (target instanceof Element && target.closest("a[href]"))
				note({ focus: null });
		};
		window.addEventListener("click", follow, true);
		return () => {
			window.removeEventListener("click", follow, true);
			for (const type of INPUT)
				window.removeEventListener(type, settle, options);
		};
	}, [arrival]);

	// A reload returns to the row that has the focus now, not to an earlier one.
	// biome-ignore lint/correctness/useExhaustiveDependencies: note only reads refs
	useEffect(() => {
		if (!panel || !layout || selected !== null) return;
		const leave = () => {
			const row = document.activeElement;
			const id = row instanceof HTMLElement && row.dataset.section;
			if (settled.current === arrival)
				note({ focus: id && onScreen(row) && rowOf(id) ? id : null });
		};
		window.addEventListener("pagehide", leave);
		return () => window.removeEventListener("pagehide", leave);
	}, [panel, layout, selected, arrival, rowOf]);

	// Puts the focus where each arrival leads: the section that was opened, the
	// row it was opened from, or the search box. A link followed from here, such
	// as "Read the post", is ReadingPosition's to find.
	useLayoutEffect(() => {
		if (!layout) return;
		const opened = selected !== null;
		const closed = wasOpen.current && !opened;
		wasOpen.current = opened;
		if (settled.current === arrival) return;
		const { by, saved, focus } = arrival;
		const pane = paneRef.current;
		const input = inputRef.current;
		const active = document.activeElement;
		if (panel && pane && (opened || missing)) {
			settled.current = arrival;
			const returning = saved && by === "POP";
			// A shared link shows its section, unless the reader has moved on.
			const busy = returning
				? pane.contains(active) && active !== input
				: !saved && (active !== document.body || window.scrollY > 0);
			if (busy) return;
			pane
				.querySelector<HTMLElement>("[data-arrive]")
				?.focus({ preventScroll: true });
			if (!returning && !window.matchMedia("(min-width: 64rem)").matches)
				pane.scrollIntoView({
					behavior:
						!saved ||
						window.matchMedia("(prefers-reduced-motion: reduce)").matches
							? "auto"
							: "smooth",
				});
			return;
		}
		if (focus) {
			const target = focus === SEARCH_BOX ? input : rowOf(focus);
			// The row may be one of the results the model has yet to add.
			const searching = engineState === "idle" || engineState === "loading";
			// Until then the index is there, which the results are about to replace.
			const early = !target || (target !== input && !hits.length);
			if (early && term && searching) return;
			settled.current = arrival;
			if (target) returnTo(target, listRef.current);
			else focusVisible(pane, mapRef.current);
			return;
		}
		settled.current = arrival;
		if (closed && saved && active !== input) focusVisible(pane, mapRef.current);
	}, [
		layout,
		arrival,
		panel,
		selected,
		missing,
		term,
		hits,
		engineState,
		rowOf,
	]);

	// The topic goes in the address and the search doesn't, so a link opened in a
	// new tab leaves the search behind.
	const toLab = (
		<Button
			asChild
			variant="link"
			size="sm"
			className={cn(
				"pointer-events-auto px-0 has-[>svg]:px-0",
				inline && "min-h-11",
			)}
		>
			<RouterLink
				to={labPath({ ...EMPTY, topic: entry.topic })}
				state={entryState({ ...EMPTY, topic: entry.topic, query })}
			>
				Open the full map <ArrowRight aria-hidden="true" />
			</RouterLink>
		</Button>
	);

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
				{toLab}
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
				if (hits.length) openPost(hrefFor(layout, hits[0]));
				else if (term && engineState === "loading") setWaitingIn(arrival);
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
					ref={inputRef}
					type="search"
					value={query}
					onChange={(e) =>
						search(e.target.value, { section: null, pushed: false })
					}
					onKeyDown={(e) => {
						if (e.key === "Escape") search("");
					}}
					onBlur={() => setWaitingIn(null)}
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
				if (inline) keep({ section: null });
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
					<section
						aria-label="Map"
						tabIndex={-1}
						ref={mapRef}
						className="relative h-[60svh] min-h-[320px] overflow-hidden rounded-xl border bg-card focus:not-focus-visible:outline-none lg:h-[calc(100svh-22rem)] lg:min-h-[420px]"
					>
						{map}
						<div className="absolute bottom-3 left-3">{replay}</div>
					</section>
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
									section={entry.named}
									neighbours={nearestElsewhere(layout, selected, neighbours)}
									onSelect={(chunk) => openSection(chunk)}
									onClose={close}
									share
								/>
							</div>
						)}
						<SectionList
							ref={listRef}
							id={hits.length ? `results-${term}` : "index"}
							hidden={selected !== null}
							notice={
								missing && (
									<MissingSection layout={layout} doc={place?.doc ?? null} />
								)
							}
						>
							{hits.length ? (
								<PaneSection
									label={`Closest to “${term}”`}
									action={
										<CopyButton
											key={term}
											text={window.location.origin + searchLink(term)}
											label="Copy link"
											size="sm"
										/>
									}
								>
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
										expanded={entry.expanded}
										onExpand={(expanded) => keep({ expanded })}
										onBrowse={browseIndex}
										onSelect={(chunk) => openFromList(chunk)}
										onTopic={
											unsupported
												? undefined
												: (t) =>
														search("", {
															topic: t === null ? null : layout.topics[t].id,
															section: null,
															pushed: false,
														})
										}
									/>
								</div>
							)}
						</SectionList>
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
						{toLab}
						{selected !== null && layout ? (
							<div className="rounded-lg border bg-card p-4 wrap-anywhere">
								<SelectedSection
									layout={layout}
									chunk={selected}
									section={entry.named}
									heading="h3"
									neighbours={[]}
									onSelect={open}
									onClose={() => {
										keep({ section: null });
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
									search("", {
										topic: v === "" ? null : layout.topics[Number(v)].id,
										section: null,
									});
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
							{!inline && toLab}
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
	action,
	children,
}: {
	label: ReactNode;
	/** A button beside the label. */
	action?: ReactNode;
	children: ReactNode;
}) {
	const heading = (
		<h2 className="min-w-0 font-serif text-lg italic wrap-anywhere">{label}</h2>
	);
	return (
		<section className="space-y-2">
			{action ? (
				<div className="flex items-center justify-between gap-2">
					{heading}
					{action}
				</div>
			) : (
				heading
			)}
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
	onSelect: (chunk: number, section: boolean) => void;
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
							data-section={chunk.id}
							onClick={() => onSelect(c, section)}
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

/**
 * The results or the index, below any notice. Each `id` starts at the top as a
 * new list. The notice stays when results replace the index, with its focus.
 */
export function SectionList({
	ref,
	id,
	hidden,
	notice,
	children,
}: {
	ref?: Ref<HTMLDivElement>;
	id: string;
	hidden: boolean;
	notice: ReactNode;
	children: ReactNode;
}) {
	return (
		<>
			{notice}
			<div
				ref={ref}
				key={id}
				hidden={hidden}
				className="min-h-96 flex-1 overflow-y-auto lg:min-h-0 lg:pr-1"
			>
				{children}
			</div>
		</>
	);
}

/** In place of a section that a link or a history entry still names. */
function MissingSection({
	layout,
	doc: index,
}: {
	layout: LatentLayout;
	/** The post it came from, if that is still here. */
	doc: number | null;
}) {
	const doc = index === null ? null : layout.docs[index];
	return (
		<Alert
			role="group"
			aria-label="That section isn’t on the current map."
			data-arrive
			tabIndex={-1}
			className="shrink-0"
		>
			<AlertTitle className="line-clamp-none">
				That section isn’t on the current map.
			</AlertTitle>
			<AlertDescription>
				{doc ? (
					<>
						<p>
							It may have been renamed or rewritten. The{" "}
							{KIND[doc.kind].toLowerCase()} it came from is still here.
						</p>
						<RouterLink
							to={doc.href}
							className="py-2 text-primary hover:underline"
						>
							<MarkdownText content={doc.title} />
						</RouterLink>
					</>
				) : (
					<p>It may have been renamed or removed.</p>
				)}
			</AlertDescription>
		</Alert>
	);
}

/** One section, read in place, with its nearest neighbours on the map. */
export function SelectedSection({
	heading: Heading = "h2",
	layout,
	chunk,
	section,
	neighbours,
	onSelect,
	onClose,
	share = false,
}: {
	heading?: "h2" | "h3";
	layout: LatentLayout;
	chunk: number;
	/** Whether to name the section and open there, not at the post's start. */
	section: boolean;
	neighbours: number[];
	onSelect: (chunk: number) => void;
	onClose: () => void;
	/** Whether to offer a link to this section on the map. */
	share?: boolean;
}) {
	const c = layout.chunks[chunk];
	const doc = layout.docs[c.doc];
	const name = section && c.heading;
	return (
		<div className="space-y-6">
			<article
				className="space-y-3 focus:not-focus-visible:outline-none"
				data-arrive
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
					<MarkdownText content={c.snippet} source={doc.href} />
				</p>
				<div className="flex flex-wrap items-center gap-2">
					<Button asChild variant="outline" size="sm">
						<RouterLink to={hrefFor(layout, { doc: c.doc, chunk, section })}>
							Read the {KIND[doc.kind].toLowerCase()}
							<ArrowRight />
						</RouterLink>
					</Button>
					{share && (
						<CopyButton
							text={window.location.origin + sectionLink(c.id)}
							label="Copy link to section"
							size="sm"
						/>
					)}
				</div>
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
