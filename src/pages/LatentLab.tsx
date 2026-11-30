import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { LatentSpace, TOPIC_COLORS } from "../components/latent/LatentSpace";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import {
	type LatentLayout,
	type LatentSearch,
	type LatentTrajectory,
	loadLayout,
	loadSearch,
	loadTrajectory,
	type SearchResult,
} from "../lib/latent/data";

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

/**
 * Work-in-progress home for the latent-space map: every section of every
 * post, project and talk, laid out in 3D by t-SNE over its embedding.
 * Not linked from the nav yet.
 */
export function LatentLab() {
	useDocumentMeta({
		title: "Latent space | Dylan Skinner",
		description:
			"Every section of everything Dylan Skinner has written, embedded and laid out in 3D. Search it by meaning.",
	});
	const navigate = useNavigate();

	const [layout, setLayout] = useState<LatentLayout | null>(null);
	const [trajectory, setTrajectory] = useState<LatentTrajectory | null>(null);
	const [loadError, setLoadError] = useState(false);
	const [unsupported, setUnsupported] = useState(false);

	const [topic, setTopic] = useState<number | null>(null);
	const [replayKey, setReplayKey] = useState(0);

	const [query, setQuery] = useState("");
	const [engine, setEngine] = useState<LatentSearch | null>(null);
	const [engineState, setEngineState] = useState<
		"idle" | "loading" | "ready" | "failed"
	>("idle");
	const [result, setResult] = useState<SearchResult | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		let alive = true;
		Promise.all([loadLayout(), loadTrajectory()])
			.then(([l, t]) => {
				if (!alive) return;
				setLayout(l);
				setTrajectory(t);
			})
			.catch(() => alive && setLoadError(true));
		return () => {
			alive = false;
		};
	}, []);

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

	const counts = useMemo(() => {
		if (!layout) return null;
		return { sections: layout.chunks.length, docs: layout.docs.length };
	}, [layout]);

	return (
		<div className="space-y-6">
			<header className="space-y-2">
				<p className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary">
					lab · work in progress
				</p>
				<h1 className="font-serif text-4xl italic tracking-tight text-foreground sm:text-5xl">
					Latent space
				</h1>
				<p className="max-w-2xl text-sm leading-relaxed text-foreground/60">
					Every dot is a section of something I wrote
					{counts &&
						` (${counts.sections} sections from ${counts.docs} posts, projects and talks)`}
					. Each was embedded with bge-base and placed in 3D by t-SNE, so nearby
					dots are about similar things; lines join each section to its closest
					neighbours. Search runs entirely in your browser.
				</p>
			</header>

			{loadError && (
				<p className="text-sm text-foreground/60">
					The map data didn't load. Try reloading the page.
				</p>
			)}

			{layout && !unsupported && (
				<div className="relative">
					<LatentSpace
						layout={layout}
						trajectory={trajectory}
						highlight={highlight}
						focusTopic={highlight ? null : topic}
						replayKey={replayKey}
						zoom
						onSelect={open}
						onUnsupported={onUnsupported}
						className="h-[min(70vh,640px)] min-h-[380px] w-full rounded-lg border border-foreground/10 bg-foreground/[0.02]"
					/>

					<div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col gap-2">
						{result && (
							<ol className="pointer-events-auto max-w-md overflow-hidden rounded-md border border-foreground/10 bg-background/90 text-sm backdrop-blur">
								{result.docs.map((hit, rank) => {
									const doc = layout.docs[hit.doc];
									const heading = layout.chunks[hit.chunk].heading;
									return (
										<li key={hit.doc}>
											<RouterLink
												to={doc.href}
												className={`flex items-baseline gap-2 px-3 py-1.5 hover:bg-foreground/5 ${rank === 0 ? "bg-foreground/[0.04]" : ""}`}
											>
												<span
													className="h-2 w-2 shrink-0 rounded-full"
													style={{ background: TOPIC_COLORS[doc.topic] }}
												/>
												<span className="truncate text-foreground">
													{doc.title}
												</span>
												<span className="ml-auto shrink-0 truncate font-mono text-[10px] text-foreground/40">
													{heading ? `§ ${heading.slice(0, 28)}` : doc.kind}
												</span>
											</RouterLink>
										</li>
									);
								})}
							</ol>
						)}
						<form
							className="pointer-events-auto flex max-w-md items-center gap-2 rounded-md border border-foreground/10 bg-background/90 px-3 py-2 backdrop-blur"
							onSubmit={(e) => {
								e.preventDefault();
								const top = result?.docs[0];
								if (top) navigate(layout.docs[top.doc].href);
							}}
						>
							<span className="font-mono text-xs text-primary">/</span>
							<input
								ref={inputRef}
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
								placeholder="search by meaning, e.g. “ppo clipped objective”"
								aria-label="Search the map"
								className="w-full bg-transparent font-mono text-sm text-foreground placeholder:text-foreground/35 focus:outline-none"
							/>
							<span className="shrink-0 font-mono text-[10px] text-foreground/40">
								{engineState === "loading" && "loading model…"}
								{engineState === "failed" && "search unavailable"}
								{engineState === "ready" &&
									query &&
									!result &&
									"no known words"}
							</span>
						</form>
						<div className="pointer-events-auto flex flex-wrap gap-1.5">
							{layout.topics.map((t, i) => (
								<button
									key={t.id}
									type="button"
									onClick={() => {
										setQuery("");
										setTopic(topic === i ? null : i);
									}}
									aria-pressed={topic === i}
									className={`inline-flex items-center gap-1.5 rounded-full border border-foreground/10 bg-background/80 px-2.5 py-0.5 font-mono text-[10.5px] text-foreground/80 backdrop-blur transition-opacity ${topic !== null && topic !== i ? "opacity-45" : ""}`}
								>
									<span
										className="h-1.5 w-1.5 rounded-full"
										style={{ background: TOPIC_COLORS[i] }}
									/>
									{t.label}
								</button>
							))}
							<button
								type="button"
								onClick={() => setReplayKey((k) => k + 1)}
								className="rounded-full border border-foreground/10 bg-background/80 px-2.5 py-0.5 font-mono text-[10.5px] text-foreground/60 backdrop-blur"
							>
								replay t-SNE
							</button>
						</div>
					</div>
				</div>
			)}

			{layout && unsupported && <FallbackList layout={layout} />}
		</div>
	);
}

/** Shown when WebGL is unavailable: the same content, grouped by topic. */
function FallbackList({ layout }: { layout: LatentLayout }) {
	return (
		<div className="grid gap-6 sm:grid-cols-2">
			{layout.topics.map((t, i) => (
				<section key={t.id}>
					<h2 className="mb-2 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-foreground/60">
						<span
							className="h-2 w-2 rounded-full"
							style={{ background: TOPIC_COLORS[i] }}
						/>
						{t.label}
					</h2>
					<ul className="space-y-1 text-sm">
						{layout.docs
							.filter((d) => d.topic === i)
							.map((d) => (
								<li key={d.id}>
									<RouterLink
										to={d.href}
										className="text-foreground hover:text-primary"
									>
										{d.title}
									</RouterLink>
								</li>
							))}
					</ul>
				</section>
			))}
		</div>
	);
}
