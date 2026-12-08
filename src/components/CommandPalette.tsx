import { defaultFilter } from "cmdk";
import {
	Activity,
	BookOpen,
	Code,
	Download,
	Home,
	Mail,
	Mic,
	Moon,
	Orbit,
	Sparkles,
	Sun,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandSeparator,
	CommandShortcut,
} from "@/components/ui/command";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { useTheme } from "../hooks/ThemeContext";
import { type SearchItem, useSearch } from "../hooks/useSearch";
import {
	type LatentLayout,
	type LatentSearch,
	loadLayout,
	loadSearch,
} from "../lib/latent/data";

const EMAIL = "DylanSkinner65@gmail.com";
const RESUME = "/Dylan Skinner - Resume (Website - 21 Jan).pdf";
const OPEN_EVENT = "command-palette:open";
/** Results carry this prefix so the filter below keeps them as ranked. */
const RESULT = "result:";

/** Open the palette from anywhere, e.g. the header's search button. */
export function openCommandPalette() {
	window.dispatchEvent(new Event(OPEN_EVENT));
}

function isEditableElement(element: Element | null): boolean {
	if (!element) return false;
	if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") {
		return true;
	}
	return element instanceof HTMLElement && element.isContentEditable;
}

const ROUTE: Record<SearchItem["type"], string> = {
	blog: "blog",
	talk: "talks",
	project: "projects",
};

interface Hit {
	href: string;
	title: string;
	meta: string;
	kind: "blog" | "talk" | "project";
}

/** The search model is ~4 MB, so it loads only once the palette opens. */
function useSemanticSearch(query: string, enabled: boolean) {
	const [engine, setEngine] = useState<{
		search: LatentSearch;
		layout: LatentLayout;
	} | null>(null);
	const [state, setState] = useState<"idle" | "loading" | "ready" | "failed">(
		"idle",
	);
	const [hits, setHits] = useState<Hit[]>([]);

	useEffect(() => {
		if (!enabled || state !== "idle") return;
		setState("loading");
		Promise.all([loadSearch(), loadLayout()])
			.then(([search, layout]) => {
				setEngine({ search, layout });
				setState("ready");
			})
			.catch(() => setState("failed"));
	}, [enabled, state]);

	useEffect(() => {
		const q = query.trim();
		if (!engine || !q) {
			setHits([]);
			return;
		}
		const t = window.setTimeout(() => {
			const result = engine.search.search(q, 6);
			setHits(
				(result?.docs ?? []).map((hit) => {
					const doc = engine.layout.docs[hit.doc];
					const heading = engine.layout.chunks[hit.chunk].heading;
					const kind =
						doc.kind === "blog"
							? "blog"
							: doc.kind === "talks"
								? "talk"
								: "project";
					return {
						href: doc.href,
						title: doc.title,
						meta: heading ? `§ ${heading}` : kind,
						kind,
					};
				}),
			);
		}, 90);
		return () => window.clearTimeout(t);
	}, [engine, query]);

	return { hits, loading: state === "loading" };
}

function HitIcon({ kind }: { kind: Hit["kind"] }) {
	if (kind === "blog") return <BookOpen />;
	if (kind === "talk") return <Mic />;
	return <Code />;
}

export function CommandPalette() {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const navigate = useNavigate();
	const { setTheme, resolvedTheme } = useTheme();
	// Only build the (full-corpus) keyword index once the palette first opens.
	const { results, ready, failed } = useSearch(query, open);
	const semantic = useSemanticSearch(query, open);

	useEffect(() => {
		const onOpen = () => setOpen(true);
		const down = (e: KeyboardEvent) => {
			if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				setOpen((o) => !o);
				return;
			}
			if (open || e.metaKey || e.ctrlKey || e.altKey) return;
			if (isEditableElement(document.activeElement)) return;
			const key = e.key.toLowerCase();
			if (key === "t") setTheme(resolvedTheme === "dark" ? "light" : "dark");
			if (key === "e") navigator.clipboard.writeText(EMAIL);
		};
		document.addEventListener("keydown", down);
		window.addEventListener(OPEN_EVENT, onOpen);
		return () => {
			document.removeEventListener("keydown", down);
			window.removeEventListener(OPEN_EVENT, onOpen);
		};
	}, [open, resolvedTheme, setTheme]);

	// Meaning first; keyword matches fill in what the model missed (and stand
	// in for it while it loads).
	const keywordHits = useMemo(() => {
		const seen = new Set(semantic.hits.map((h) => h.href));
		return results
			.map(({ item }) => ({
				href: `/${ROUTE[item.type]}/${item.slug}`,
				title: item.title,
				meta: `${item.type} · ${item.date}`,
				kind: item.type,
			}))
			.filter((h) => !seen.has(h.href))
			.slice(0, semantic.hits.length ? 4 : 8);
	}, [results, semantic.hits]);

	// Results arrive after cmdk has already picked an item, so point it at the
	// best hit whenever the hits change.
	const [selected, setSelected] = useState("");
	const firstHit = semantic.hits[0]?.href ?? keywordHits[0]?.href;
	useEffect(() => {
		if (!firstHit) return;
		setSelected(
			semantic.hits.length ? `${RESULT}${firstHit}` : `${RESULT}kw:${firstHit}`,
		);
	}, [firstHit, semantic.hits.length]);

	const run = (command: () => void) => {
		setOpen(false);
		command();
	};

	const go = (to: string) => () => run(() => navigate(to));

	return (
		<Dialog
			open={open}
			onOpenChange={(o) => {
				setOpen(o);
				if (!o) setQuery("");
			}}
		>
			<DialogHeader className="sr-only">
				<DialogTitle>Command palette</DialogTitle>
				<DialogDescription>
					Search the site by meaning or keyword, or run a command.
				</DialogDescription>
			</DialogHeader>
			<DialogContent className="overflow-hidden p-0" showCloseButton={false}>
				<Command
					value={selected}
					onValueChange={setSelected}
					filter={(value, search, keywords) =>
						value.startsWith(RESULT)
							? 1
							: defaultFilter(value, search, keywords)
					}
					className="**:data-[slot=command-input-wrapper]:h-12 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.2em] [&_[cmdk-group]]:px-2 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-2.5"
				>
					<CommandInput
						placeholder="Search by meaning, or type a command…"
						value={query}
						onValueChange={setQuery}
					/>
					<CommandList className="max-h-[min(420px,60vh)]">
						<CommandEmpty>
							{failed
								? "Search is unavailable right now."
								: ready || semantic.hits.length
									? `No results found for "${query}"`
									: "Loading search index…"}
						</CommandEmpty>

						{query && semantic.hits.length > 0 && (
							<CommandGroup heading="By meaning">
								{semantic.hits.map((h) => (
									<CommandItem
										key={h.href}
										value={`${RESULT}${h.href}`}
										onSelect={go(h.href)}
									>
										<HitIcon kind={h.kind} />
										<span className="truncate">{h.title}</span>
										<CommandShortcut className="max-w-[40%] truncate font-mono tracking-normal">
											{h.meta}
										</CommandShortcut>
									</CommandItem>
								))}
							</CommandGroup>
						)}

						{query && keywordHits.length > 0 && (
							<CommandGroup heading="Keyword matches">
								{keywordHits.map((h) => (
									<CommandItem
										key={h.href}
										value={`${RESULT}kw:${h.href}`}
										onSelect={go(h.href)}
									>
										<HitIcon kind={h.kind} />
										<span className="truncate">{h.title}</span>
										<CommandShortcut className="font-mono tracking-normal">
											{h.meta}
										</CommandShortcut>
									</CommandItem>
								))}
							</CommandGroup>
						)}

						{query && semantic.loading && (
							<div className="flex items-center gap-2 px-4 py-2 text-xs text-muted-foreground">
								<Spinner className="size-3" />
								Loading the search model…
							</div>
						)}

						<CommandSeparator />
						<CommandGroup heading="Navigation">
							<CommandItem onSelect={go("/")}>
								<Home />
								Home
							</CommandItem>
							<CommandItem onSelect={go("/blog")}>
								<BookOpen />
								Blog
							</CommandItem>
							<CommandItem onSelect={go("/projects")}>
								<Code />
								Projects
							</CommandItem>
							<CommandItem onSelect={go("/talks")}>
								<Mic />
								Talks
							</CommandItem>
							<CommandItem onSelect={go("/live-nhl")}>
								<Activity />
								Live NHL
							</CommandItem>
							<CommandItem onSelect={go("/lab/latent")}>
								<Orbit />
								Latent space map
							</CommandItem>
							{query && (
								<CommandItem
									value={`search all ${query}`}
									onSelect={go(`/search?q=${encodeURIComponent(query)}`)}
								>
									<Sparkles />
									Search everything for “{query}”
								</CommandItem>
							)}
						</CommandGroup>

						<CommandSeparator />
						<CommandGroup heading="Actions">
							<CommandItem
								onSelect={() =>
									run(() =>
										setTheme(resolvedTheme === "dark" ? "light" : "dark"),
									)
								}
							>
								{resolvedTheme === "dark" ? <Sun /> : <Moon />}
								Toggle {resolvedTheme === "dark" ? "light" : "dark"} mode
								<CommandShortcut>
									<Kbd>T</Kbd>
								</CommandShortcut>
							</CommandItem>
							<CommandItem
								onSelect={() =>
									run(() => {
										navigator.clipboard.writeText(EMAIL);
										alert("Email copied to clipboard!");
									})
								}
							>
								<Mail />
								Copy email
								<CommandShortcut>
									<Kbd>E</Kbd>
								</CommandShortcut>
							</CommandItem>
							<CommandItem
								onSelect={() => run(() => window.open(RESUME, "_blank"))}
							>
								<Download />
								Download resume
							</CommandItem>
						</CommandGroup>
					</CommandList>

					<div className="flex items-center justify-end gap-4 border-t px-4 py-2.5 text-xs text-muted-foreground">
						<span className="flex items-center gap-1.5">
							<KbdGroup>
								<Kbd>↑</Kbd>
								<Kbd>↓</Kbd>
							</KbdGroup>
							navigate
						</span>
						<span className="flex items-center gap-1.5">
							<Kbd>↵</Kbd>
							select
						</span>
						<span className="flex items-center gap-1.5">
							<Kbd>Esc</Kbd>
							close
						</span>
					</div>
				</Command>
			</DialogContent>
		</Dialog>
	);
}
