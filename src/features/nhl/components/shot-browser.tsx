import { ChevronLeft, ChevronRight, List, X } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Game } from "@/features/nhl/types";
import { periodLabel, playClock } from "@/features/nhl/utils/plays";
import { searchShots, shotName } from "@/features/nhl/utils/shot-browser";
import type { Shot } from "@/features/nhl/utils/shots";
import { matchupColors } from "@/features/nhl/utils/teams";

interface BrowserProps {
	game: Game;
	options: Shot[];
	activeIndex: number | null;
	allowFullGame: boolean;
	hasShots: boolean;
	revealNext?: () => number | undefined;
	onSelect: (index: number | null) => void;
}

function ShotPicker({
	game,
	options,
	activeIndex,
	onSelect,
}: Pick<BrowserProps, "game" | "options" | "activeIndex" | "onSelect">) {
	const [query, setQuery] = useState("");
	const search = useRef<HTMLInputElement>(null);
	const list = useRef<HTMLDivElement>(null);
	// The dialog portal is outside the dashboard's team color variables.
	const { resolvedTheme } = useTheme();
	const colors = matchupColors(game, resolvedTheme);
	const matches = query ? searchShots(game, options, query) : options;

	function focusRow(index: number) {
		if (index < 0) return search.current?.focus();
		const row = list.current?.querySelectorAll("button")[index];
		row?.focus({ preventScroll: true });
		row?.scrollIntoView({ block: "nearest" });
	}

	return (
		<>
			<div className="flex items-center justify-between">
				<DialogTitle className="font-serif text-2xl font-normal italic tracking-tight">
					Browse shots
				</DialogTitle>
				<DialogClose asChild>
					<Button
						variant="outline"
						size="icon"
						className="size-11"
						aria-label="Close shot list"
					>
						<X />
					</Button>
				</DialogClose>
			</div>
			<DialogDescription className="sr-only">
				Times are minutes and seconds left in the period. Use the arrow keys to
				browse and Enter to select.
			</DialogDescription>
			<Input
				ref={search}
				aria-label="Find a shot"
				placeholder="Player, team, time or outcome"
				type="search"
				autoComplete="off"
				className="h-11 md:text-base"
				value={query}
				onChange={(event) => {
					setQuery(event.target.value);
					if (list.current) list.current.scrollTop = 0;
				}}
				onKeyDown={(event) => {
					if (event.nativeEvent.isComposing || !matches.length) return;
					if (event.key === "ArrowDown") {
						event.preventDefault();
						focusRow(0);
					} else if (event.key === "Enter" && query.trim()) {
						event.preventDefault();
						list.current?.querySelector("button")?.click();
					}
				}}
			/>
			<div
				ref={list}
				className="max-h-76 scroll-pt-8 overflow-y-auto overscroll-contain max-[501px]:max-h-65"
			>
				{matches.length === 0 && (
					<p role="status" className="py-5 text-sm text-muted-foreground">
						No matching shots. Try a different player or time.
					</p>
				)}
				{matches.map((shot, index) => {
					const { play, outcome, side } = shot;
					const color = side ? colors[side] : undefined;
					const selected = shot.index === activeIndex;
					return (
						<Fragment key={play.eventId}>
							{play.period !== matches[index - 1]?.play.period && (
								<h3 className="sticky top-0 bg-card px-1 py-2 font-sans text-xs font-semibold not-italic tracking-normal text-muted-foreground">
									{play.period <= 3
										? `Period ${play.period}`
										: periodLabel(play)}
								</h3>
							)}
							<DialogClose asChild>
								<button
									type="button"
									aria-current={selected || undefined}
									aria-label={
										shotName(game, shot) +
										(shot.point ? "" : " · Location unavailable")
									}
									onClick={() => onSelect(shot.index)}
									onKeyDown={(event) => {
										if (event.key === "ArrowDown") focusRow(index + 1);
										else if (event.key === "ArrowUp") focusRow(index - 1);
										else if (event.key === "Home") focusRow(0);
										else if (event.key === "End") focusRow(matches.length - 1);
										else return;
										event.preventDefault();
									}}
									className="grid min-h-12 w-full grid-cols-[2.75rem_2rem_minmax(0,1fr)_4rem] items-center gap-1.5 border-b px-1 py-1.5 text-left text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-current:bg-accent aria-current:text-accent-foreground max-[501px]:min-h-12.5 max-[501px]:text-xs max-[360px]:grid-cols-[2.5rem_2rem_minmax(0,1fr)_3.5rem]"
								>
									<span className="font-mono text-xs font-normal">
										{play.timeRemaining ?? "—"}
									</span>
									<strong className="text-xs" style={{ color }}>
										{side ? game[side].abbrev : "—"}
									</strong>
									<span className="wrap-anywhere">
										{play.shooterName ?? "Unknown shooter"}
										{!shot.point && (
											<span className="block text-xs font-normal text-muted-foreground">
												Location unavailable
											</span>
										)}
									</span>
									<strong
										className="text-right text-xs"
										style={{ color: outcome === "Goal" ? color : undefined }}
									>
										{outcome}
									</strong>
								</button>
							</DialogClose>
						</Fragment>
					);
				})}
			</div>
		</>
	);
}

export function ShotBrowser(props: BrowserProps) {
	const {
		game,
		options,
		activeIndex,
		allowFullGame,
		hasShots,
		onSelect,
		revealNext,
	} = props;
	const [noLaterShot, setNoLaterShot] = useState<{
		index: number | null;
		count: number;
	}>();
	useEffect(() => {
		if (!noLaterShot) return;
		const timer = window.setTimeout(() => setNoLaterShot(undefined), 3000);
		return () => window.clearTimeout(timer);
	}, [noLaterShot]);
	// Compare feed positions even when a chart pin is between matching attempts.
	const previous = options
		.filter((shot) => activeIndex === null || shot.index < activeIndex)
		.at(-1);
	const next = options.find(
		(shot) => activeIndex === null || shot.index > activeIndex,
	);
	const position = options.findIndex((shot) => shot.index === activeIndex);
	const pinned = options[position];
	const count = options.length;
	const fullGame = allowFullGame && activeIndex !== null;
	const title = pinned
		? (pinned.play.shooterName ?? "Unknown shooter")
		: count
			? `Browse shots · ${count}`
			: hasShots
				? "No matching shots"
				: "No attempts yet";
	const detail = pinned
		? `${pinned.side ? game[pinned.side].abbrev : "—"} · ${pinned.outcome} · ${playClock(pinned.play).replace(" · ", " ")}`
		: count
			? fullGame
				? "Browse full game"
				: "Find a player or play"
			: hasShots
				? "Change the filters"
				: "";
	return (
		<div>
			<div className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] gap-1.5 @md:gap-2">
				<Button
					variant="outline"
					size="icon"
					className="h-13.5 w-11"
					aria-label="Previous attempt"
					disabled={!previous}
					onClick={() => previous && onSelect(previous.index)}
				>
					<ChevronLeft className="size-5" />
				</Button>
				<Dialog>
					<DialogTrigger asChild>
						<Button
							variant="outline"
							disabled={!count}
							className="h-13.5 min-w-0 justify-between gap-1 text-left has-[>svg]:px-2 @md:has-[>svg]:px-3"
							aria-label={
								pinned
									? `Browse shots · ${count}, selected ${shotName(game, pinned)}`
									: undefined
							}
						>
							<span className="min-w-0">
								<span className="block truncate">{title}</span>
								<span className="block truncate text-xs font-normal text-muted-foreground">
									{detail}
								</span>
							</span>
							<List
								className={
									pinned
										? "size-4.5 shrink-0 @max-[20rem]:hidden"
										: "size-4.5 shrink-0"
								}
							/>
						</Button>
					</DialogTrigger>
					<DialogContent
						showCloseButton={false}
						className="max-h-[95dvh] max-w-[29rem] grid-rows-[auto_auto_minmax(0,1fr)] gap-2.5 rounded-2xl bg-card p-4 max-[501px]:top-auto max-[501px]:bottom-0 max-[501px]:max-w-full max-[501px]:translate-y-0 max-[501px]:rounded-b-none max-[501px]:border-b-0 max-[501px]:px-3.5 max-[501px]:pt-3 max-[501px]:pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-[29rem]"
						onOpenAutoFocus={(event) => {
							// The close button comes first so touch users don't get a keyboard.
							const dialog = event.target;
							if (!(dialog instanceof HTMLElement)) return;
							if (window.matchMedia("(pointer: fine)").matches) {
								event.preventDefault();
								dialog.querySelector("input")?.focus({ preventScroll: true });
							}
							dialog
								.querySelector('[aria-current="true"]')
								?.scrollIntoView({ block: "center" });
						}}
					>
						<ShotPicker {...props} />
					</DialogContent>
				</Dialog>
				<Button
					variant="outline"
					size="icon"
					className="h-13.5 w-11"
					aria-label="Next attempt"
					aria-description={
						revealNext ? "Reveal the next matching attempt" : undefined
					}
					disabled={!next && !revealNext}
					onClick={() => {
						const index = revealNext ? revealNext() : next?.index;
						setNoLaterShot(
							index === undefined ? { index: activeIndex, count } : undefined,
						);
						if (index !== undefined) onSelect(index);
					}}
				>
					<ChevronRight className="size-5" />
				</Button>
			</div>
			<div className="flex min-h-11 items-center justify-between gap-2 text-xs text-muted-foreground">
				<span role="status">
					{revealNext &&
					noLaterShot?.index === activeIndex &&
					noLaterShot.count === count ? (
						"No later matching attempts yet."
					) : (
						<>
							{pinned && (
								<>
									<span className="sr-only">{shotName(game, pinned)}. </span>
									Attempt {position + 1} of {count}
								</>
							)}
							{pinned && !pinned.point && " · Location unavailable"}
							{!pinned && count > 0 && "Tap a mark or browse by period"}
						</>
					)}
				</span>
				{fullGame && (
					<Button
						variant="link"
						className="min-h-11 px-1"
						onClick={() => onSelect(null)}
					>
						All shots
						<span className="sr-only">
							{" "}
							for the full game with the current filters
						</span>
					</Button>
				)}
			</div>
		</div>
	);
}
