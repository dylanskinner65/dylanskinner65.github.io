import { RotateCcw } from "lucide-react";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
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
import { cn } from "@/lib/utils";
import {
	type LatentLayout,
	type LatentSearch,
	type LatentTrajectory,
	loadLayout,
	loadSearch,
	loadTrajectory,
	type SearchResult,
} from "../../lib/latent/data";
import { MarkdownText } from "../MarkdownText";
import { LatentSpace, TOPIC_COLORS } from "./LatentSpace";

// Sections scoring within this much of the best match light up on the map.
const LIGHT_BAND = 0.1;
const MAX_LIT = 30;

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
	/** Overlay in the top-left corner, e.g. a title. */
	children?: ReactNode;
	/** Classes for the column the overlays sit in (to line up with the page). */
	contentClassName?: string;
	/** Classes for the 3D canvas, e.g. to keep it clear of something beside it. */
	mapClassName?: string;
}

/**
 * The latent-space map with its search box, results, topic chips and replay
 * button laid over it. Falls back to a topic-grouped list without WebGL.
 */
export function LatentExplorer({
	className,
	zoom = false,
	children,
	contentClassName,
	mapClassName,
}: LatentExplorerProps) {
	const navigate = useNavigate();
	const { layout, trajectory, error } = useLatentLayout();
	const [unsupported, setUnsupported] = useState(false);
	const [topic, setTopic] = useState<number | null>(null);
	const [replayKey, setReplayKey] = useState(0);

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

	const highlight = useMemo(
		() => (result ? highlightFor(result) : null),
		[result],
	);
	const onUnsupported = useCallback(() => setUnsupported(true), []);
	const open = useCallback(
		(chunk: number) => {
			if (!layout) return;
			navigate(layout.docs[layout.chunks[chunk].doc].href);
		},
		[layout, navigate],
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

	return (
		<div className={cn("relative", className)}>
			{layout && (
				<LatentSpace
					layout={layout}
					trajectory={trajectory}
					highlight={highlight}
					focusTopic={highlight ? null : topic}
					replayKey={replayKey}
					zoom={zoom}
					onSelect={open}
					onUnsupported={onUnsupported}
					className={cn("absolute inset-0", mapClassName)}
				/>
			)}

			{children && (
				<div className="pointer-events-none absolute inset-x-4 top-4 sm:inset-x-6 sm:top-6">
					<div className={contentClassName}>{children}</div>
				</div>
			)}

			{layout && (
				<div className="pointer-events-none absolute inset-x-3 bottom-3 sm:inset-x-6 sm:bottom-6">
					<div className={cn("flex flex-col gap-2", contentClassName)}>
						{result && (
							<Card className="pointer-events-auto max-w-md gap-0 overflow-hidden py-1">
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
													<ItemActions className="max-w-[45%] truncate font-mono text-[10px] text-muted-foreground">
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
						<form
							className="pointer-events-auto max-w-md"
							onSubmit={(e) => {
								e.preventDefault();
								const q = query.trim();
								const top = (q && engine ? engine.search(q, 1) : result)
									?.docs[0];
								if (top) navigate(layout.docs[top.doc].href);
							}}
						>
							<InputGroup className="bg-background">
								<InputGroupAddon>
									<InputGroupText className="font-mono text-primary">
										/
									</InputGroupText>
								</InputGroupAddon>
								<InputGroupInput
									type="search"
									value={query}
									onFocus={wakeSearch}
									onPointerEnter={wakeSearch}
									onChange={(e) => {
										wakeSearch();
										setQuery(e.target.value);
									}}
									onKeyDown={(e) => {
										if (e.key === "Escape") setQuery("");
									}}
									placeholder="search by meaning, try “clipped objective”"
									aria-label="Search the map"
								/>
								<InputGroupAddon
									align="inline-end"
									className="font-mono text-[10px]"
								>
									{engineState === "loading" && (
										<>
											<Spinner />
											loading model…
										</>
									)}
									{engineState === "failed" &&
										"search didn’t load; pick a topic below"}
									{engineState === "ready" &&
										query &&
										!result &&
										"no matches; try “PPO” or “evals”"}
								</InputGroupAddon>
							</InputGroup>
						</form>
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
							<Button
								type="button"
								variant="outline"
								size="xs"
								onClick={() => setReplayKey((k) => k + 1)}
								className="h-8 rounded-full bg-background px-3 text-xs text-muted-foreground sm:h-7"
							>
								<RotateCcw />
								replay t-SNE
							</Button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}

/** Shown when WebGL is unavailable: the same content, grouped by topic. */
export function LatentFallbackList({ layout }: { layout: LatentLayout }) {
	return (
		<div className="grid gap-4 sm:grid-cols-2">
			{layout.topics.map((t, i) => (
				<Card key={t.id} className="gap-2 py-4">
					<CardHeader className="px-4">
						<CardTitle className="flex items-center gap-2 font-mono text-xs font-normal uppercase tracking-wider text-muted-foreground">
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
