import { ArrowRight, RotateCcw, X } from "lucide-react";
import {
	type ReactNode,
	useCallback,
	useEffect,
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
import {
	LatentSpace,
	TOPIC_COLORS,
} from "@/features/latent/components/latent-space";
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
	const [unsupported, setUnsupported] = useState(false);
	const [topic, setTopic] = useState<number | null>(null);
	const [replayKey, setReplayKey] = useState(0);
	const [selected, setSelected] = useState<number | null>(null);
	const paneRef = useRef<HTMLElement>(null);

	const [query, setQuery] = useState("");
	const [engine, setEngine] = useState<LatentSearch | null>(null);
	const [engineState, setEngineState] = useState<
		"idle" | "loading" | "ready" | "failed"
	>("idle");
	const [result, setResult] = useState<SearchResult | null>(null);

	// the search model is ~4 MB, so fetch it only once someone starts to search
	const wakeSearch = useCallback(() => {
		if (engineState !== "idle") return;
		setEngineState("loading");
		loadSearch()
			.then((s) => {
				setEngine(s);
				setEngineState("ready");
			})
			.catch(() => setEngineState("failed"));
	}, [engineState]);

	useEffect(() => {
		if (!engine) return;
		const q = query.trim();
		if (!q) {
			setResult(null);
			return;
		}
		const t = window.setTimeout(() => setResult(engine.search(q, 6)), 90);
		return () => window.clearTimeout(t);
	}, [engine, query]);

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
		return result ? highlightFor(result) : null;
	}, [panel, selected, layout, neighbours, result]);

	const onUnsupported = useCallback(() => setUnsupported(true), []);
	const open = useCallback(
		(chunk: number) => {
			if (!layout) return;
			if (panel) {
				setSelected(chunk);
				if (!window.matchMedia("(min-width: 64rem)").matches)
					paneRef.current?.scrollIntoView({
						behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
							.matches
							? "auto"
							: "smooth",
					});
			} else navigate(layout.docs[layout.chunks[chunk].doc].href);
		},
		[layout, navigate, panel],
	);

	if (error)
		return (
			<Empty>
				<EmptyDescription>
					The map didn't load. Try reloading the page.
				</EmptyDescription>
			</Empty>
		);
	if (layout && unsupported) return <LatentFallbackList layout={layout} />;

	const map = layout && (
		<LatentSpace
			layout={layout}
			trajectory={trajectory}
			highlight={highlight}
			focusTopic={highlight ? null : topic}
			replayKey={replayKey}
			zoom={zoom}
			onSelect={open}
			selectHint={panel ? "click to read it beside the map" : undefined}
			onUnsupported={onUnsupported}
			className={cn("absolute inset-0", mapClassName)}
		/>
	);

	const searchField = layout && (
		<form
			className="pointer-events-auto w-full max-w-md"
			onSubmit={(e) => {
				e.preventDefault();
				const q = query.trim();
				const top = (q && engine ? engine.search(q, 1) : result)?.docs[0];
				if (top) navigate(layout.docs[top.doc].href);
			}}
		>
			<InputGroup className="bg-background">
				<InputGroupAddon>
					<InputGroupText className="font-mono text-primary">/</InputGroupText>
				</InputGroupAddon>
				<InputGroupInput
					type="search"
					value={query}
					onFocus={wakeSearch}
					onPointerEnter={wakeSearch}
					onChange={(e) => {
						wakeSearch();
						setQuery(e.target.value);
						setSelected(null);
					}}
					onKeyDown={(e) => {
						if (e.key === "Escape") setQuery("");
					}}
					placeholder="search by meaning, try “clipped objective”"
					aria-label="Search the map"
				/>
				<InputGroupAddon align="inline-end" className="text-xs">
					{engineState === "loading" && (
						<>
							<Spinner />
							loading model…
						</>
					)}
					{engineState === "failed" && "search didn’t load; pick a topic below"}
					{engineState === "ready" &&
						query &&
						!result &&
						"nothing close; try “PPO” or “knots”"}
				</InputGroupAddon>
			</InputGroup>
		</form>
	);

	const replay = (
		<Button
			type="button"
			variant="outline"
			size="pill"
			onClick={() => setReplayKey((k) => k + 1)}
		>
			<RotateCcw />
			{panel ? "replay how the map formed" : "replay t-SNE"}
		</Button>
	);

	if (panel)
		return (
			<div
				className={cn(
					"grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]",
					className,
				)}
			>
				<div className="relative h-[60svh] min-h-[320px] overflow-hidden rounded-xl border bg-card lg:h-[calc(100svh-22rem)] lg:min-h-[420px]">
					{map}
					<div className="absolute bottom-3 left-3">{replay}</div>
				</div>
				{layout && (
					<aside
						aria-label="Reading pane"
						ref={paneRef}
						className="flex min-h-0 scroll-mt-6 flex-col gap-5 lg:h-[calc(100svh-22rem)] lg:min-h-[420px]"
					>
						{searchField}
						<div className="min-h-0 flex-1 overflow-y-auto lg:pr-1">
							{selected !== null ? (
								<SelectedSection
									layout={layout}
									chunk={selected}
									neighbours={nearestElsewhere(layout, selected, neighbours)}
									onSelect={setSelected}
									onClose={() => setSelected(null)}
								/>
							) : result ? (
								<PaneSection label={`Closest to “${query.trim()}”`}>
									<ChunkRows
										layout={layout}
										chunks={result.docs.map((h) => h.chunk)}
										onSelect={setSelected}
									/>
								</PaneSection>
							) : (
								<TopicIndex
									layout={layout}
									topic={topic}
									onTopic={(t) => {
										setQuery("");
										setTopic(t);
									}}
								/>
							)}
						</div>
					</aside>
				)}
			</div>
		);

	return (
		<div className={cn("relative", className)}>
			{map}

			{children && (
				<div className="pointer-events-none absolute inset-x-4 top-4 sm:inset-x-6 sm:top-6">
					<div className={contentClassName}>{children}</div>
				</div>
			)}

			{layout && (
				<div className="pointer-events-none absolute inset-x-3 bottom-3 sm:inset-x-6 sm:bottom-6">
					<div className={cn("flex flex-col gap-2", contentClassName)}>
						{result && (
							<Card size="flush" className="pointer-events-auto max-w-md py-1">
								<ItemGroup>
									{result.docs.map((hit, rank) => {
										const doc = layout.docs[hit.doc];
										const heading = layout.chunks[hit.chunk].heading;
										return (
											<Item
												key={hit.doc}
												asChild
												size="sm"
												className={cn(
													"flex-nowrap rounded-none px-3 py-1.5",
													rank === 0 && "bg-muted/60",
												)}
											>
												<RouterLink to={doc.href}>
													<ItemMedia>
														<span
															className="size-2 rounded-full"
															style={{ background: TOPIC_COLORS[doc.topic] }}
														/>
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
									})}
								</ItemGroup>
							</Card>
						)}
						{searchField}
						<div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
							<ToggleGroup
								type="single"
								variant="outline"
								size="sm"
								spacing={1}
								value={topic === null ? "" : String(topic)}
								onValueChange={(v) => {
									setQuery("");
									setTopic(v === "" ? null : Number(v));
								}}
								className="flex-wrap"
							>
								{layout.topics.map((t, i) => (
									<ToggleGroupItem
										key={t.id}
										value={String(i)}
										className="h-8 rounded-full bg-background px-3 text-xs sm:h-7"
									>
										<span
											className="size-1.5 rounded-full"
											style={{ background: TOPIC_COLORS[i] }}
										/>
										{t.label}
									</ToggleGroupItem>
								))}
							</ToggleGroup>
							{replay}
						</div>
					</div>
				</div>
			)}
		</div>
	);
}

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
	chunks,
	onSelect,
}: {
	layout: LatentLayout;
	chunks: number[];
	onSelect: (chunk: number) => void;
}) {
	return (
		<ul className="divide-y border-y">
			{chunks.map((c) => {
				const chunk = layout.chunks[c];
				const doc = layout.docs[chunk.doc];
				return (
					<li key={c}>
						<button
							type="button"
							onClick={() => onSelect(c)}
							className="-mx-2 flex w-[calc(100%+1rem)] items-baseline gap-2.5 rounded-md px-2 py-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
						>
							<span
								aria-hidden="true"
								className="size-2 shrink-0 translate-y-[-1px] rounded-full"
								style={{ background: TOPIC_COLORS[doc.topic] }}
							/>
							<span className="min-w-0">
								<span className="block text-sm text-foreground">
									<MarkdownText content={doc.title} />
								</span>
								<span className="block text-xs text-muted-foreground">
									{KIND[doc.kind]}
									{chunk.heading && (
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
	layout,
	chunk,
	neighbours,
	onSelect,
	onClose,
}: {
	layout: LatentLayout;
	chunk: number;
	neighbours: number[];
	onSelect: (chunk: number) => void;
	onClose: () => void;
}) {
	const c = layout.chunks[chunk];
	const doc = layout.docs[c.doc];
	return (
		<div className="space-y-6">
			<article className="space-y-3" aria-live="polite">
				<div className="flex items-start justify-between gap-3">
					<p className="flex items-center gap-2 text-xs text-muted-foreground">
						<span
							aria-hidden="true"
							className="size-2 rounded-full"
							style={{ background: TOPIC_COLORS[c.topic] }}
						/>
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
				<h2 className="font-serif text-2xl italic leading-tight text-balance">
					<MarkdownText content={doc.title} />
				</h2>
				{c.heading && (
					<p className="text-sm text-muted-foreground">
						§ <MarkdownText content={c.heading} />
					</p>
				)}
				<p className="text-base leading-relaxed">
					<MarkdownText content={c.snippet} />
				</p>
				<Button asChild variant="outline" size="sm">
					<RouterLink to={doc.href}>
						Read the {KIND[doc.kind].toLowerCase()}
						<ArrowRight />
					</RouterLink>
				</Button>
			</article>
			{neighbours.length > 0 && (
				<PaneSection label="Nearest on the map">
					<ChunkRows layout={layout} chunks={neighbours} onSelect={onSelect} />
				</PaneSection>
			)}
		</div>
	);
}

/** Every post, project and talk by topic: the map's key and its text version. */
function TopicIndex({
	layout,
	topic,
	onTopic,
}: {
	layout: LatentLayout;
	topic: number | null;
	onTopic: (topic: number | null) => void;
}) {
	return (
		<div className="space-y-5">
			<p className="text-sm text-muted-foreground">
				Drag to turn the map, scroll to zoom, and click a dot to read that
				section here. Pick a topic to light it up.
			</p>
			{layout.topics.map((t, i) => {
				const docs = layout.docs.filter((d) => d.topic === i);
				const on = topic === i;
				return (
					<section key={t.id} className="space-y-1.5">
						<h2>
							<button
								type="button"
								aria-pressed={on}
								onClick={() => onTopic(on ? null : i)}
								className={cn(
									"-mx-2 flex items-center gap-2 rounded-md px-2 py-1 font-serif text-lg italic transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
									on && "bg-accent",
								)}
							>
								<span
									aria-hidden="true"
									className="size-2.5 rounded-full"
									style={{ background: TOPIC_COLORS[i] }}
								/>
								{t.label}
								<span className="font-mono text-xs not-italic text-muted-foreground">
									{docs.length}
								</span>
							</button>
						</h2>
						<ul className="space-y-1 pl-[1.125rem]">
							{docs.map((d) => (
								<li key={d.id}>
									<RouterLink
										to={d.href}
										className="text-sm text-foreground/90 underline-offset-4 hover:text-primary hover:underline"
									>
										<MarkdownText content={d.title} />
									</RouterLink>
								</li>
							))}
						</ul>
					</section>
				);
			})}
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
							<span
								className="size-2 rounded-full"
								style={{ background: TOPIC_COLORS[i] }}
							/>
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
