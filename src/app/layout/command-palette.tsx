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
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSiteSearch } from "@/app/use-site-search";
import { useTheme } from "@/components/theme-provider";
import {
	Command,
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

const EMAIL = "DylanSkinner65@gmail.com";
const RESUME = "/resume.pdf";
const OPEN_EVENT = "command-palette:open";
/** Results carry this prefix so the filter below keeps them as ranked. */
const RESULT = "result:";

/** Open the palette from anywhere, e.g. the header's search button. */
export function openCommandPalette(trigger: HTMLElement) {
	window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: trigger }));
}

function isEditableElement(element: Element | null): boolean {
	if (!element) return false;
	if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") {
		return true;
	}
	return element instanceof HTMLElement && element.isContentEditable;
}

function HitIcon({ kind }: { kind: "blog" | "projects" | "talks" }) {
	if (kind === "blog") return <BookOpen />;
	if (kind === "talks") return <Mic />;
	return <Code />;
}

export function CommandPalette() {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const navigate = useNavigate();
	const { setTheme, resolvedTheme } = useTheme();
	const { groups, count, busy, status } = useSiteSearch(query);
	const trigger = useRef<HTMLElement | null>(null);
	const [selected, setSelected] = useState("");
	const close = useCallback(() => {
		setOpen(false);
		setQuery("");
		setSelected("");
	}, []);

	useEffect(() => {
		const onOpen = (event: Event) => {
			trigger.current = (event as CustomEvent<HTMLElement>).detail;
			setOpen(true);
		};
		const down = (e: KeyboardEvent) => {
			if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				if (open) close();
				else {
					trigger.current =
						document.activeElement instanceof HTMLElement
							? document.activeElement
							: null;
					setOpen(true);
				}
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
	}, [close, open, resolvedTheme, setTheme]);

	// cmdk selects a command while the lazy indexes are still loading.
	const firstHit = groups[0]?.hits[0].href;
	useEffect(() => {
		if (firstHit) setSelected(RESULT + firstHit);
	}, [firstHit]);

	const run = (command: () => void) => {
		close();
		command();
	};
	const go = (to: string) => () => run(() => navigate(to));

	return (
		<Dialog
			open={open}
			onOpenChange={(o) => {
				if (!o) close();
			}}
		>
			<DialogContent
				className="overflow-hidden p-0"
				showCloseButton={false}
				onCloseAutoFocus={(event) => {
					if (trigger.current?.isConnected) {
						event.preventDefault();
						trigger.current.focus({ preventScroll: true });
					}
				}}
			>
				<DialogHeader className="sr-only">
					<DialogTitle>Command palette</DialogTitle>
					<DialogDescription>
						Search the site by meaning or keyword, or run a command.
					</DialogDescription>
				</DialogHeader>
				<Command
					value={selected}
					onValueChange={setSelected}
					filter={(value, search, keywords) =>
						value.startsWith(RESULT)
							? 1
							: defaultFilter(value, search, keywords)
					}
					className="**:data-[slot=command-input-wrapper]:h-12 [&_[cmdk-group]]:px-2 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-2.5"
				>
					<CommandInput
						placeholder="Search by meaning, or type a command…"
						value={query}
						onValueChange={setQuery}
					/>
					<CommandList className="max-h-[min(420px,60vh)]">
						<div
							role="status"
							className={
								count || !status
									? "sr-only"
									: "flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground"
							}
						>
							{busy && <Spinner className="size-3" />}
							{status}
						</div>
						{groups.map(({ label, hits }, index) => {
							const limit = 8 - (index ? groups[0].hits.length : 0);
							if (limit <= 0) return null;
							return (
								<CommandGroup heading={label} key={label}>
									{hits.slice(0, limit).map((hit) => (
										<CommandItem
											key={hit.href}
											value={RESULT + hit.href}
											onSelect={go(hit.href)}
										>
											<HitIcon kind={hit.kind} />
											<span className="truncate">{hit.title}</span>
											<CommandShortcut className="hidden shrink-0 font-mono tracking-normal sm:block">
												{hit.date}
											</CommandShortcut>
										</CommandItem>
									))}
								</CommandGroup>
							);
						})}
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
							{query.trim() && (
								<CommandItem
									value={`search all ${query}`}
									onSelect={go(`/search?q=${encodeURIComponent(query)}`)}
								>
									<Sparkles />
									<span className="truncate">
										Search everything for “{query}”
									</span>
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
