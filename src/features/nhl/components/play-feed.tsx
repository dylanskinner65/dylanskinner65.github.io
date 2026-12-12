import { ChevronDown } from "lucide-react";
import {
	type KeyboardEvent,
	memo,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import type { Game, PlayEvent } from "@/features/nhl/types";
import {
	awayChange,
	playGroups,
	playTeam,
	playText,
} from "@/features/nhl/utils/play-feed";
import {
	isResult,
	periodLabel,
	playClock,
	probabilityLabel,
} from "@/features/nhl/utils/plays";
import { cn } from "@/lib/utils";

interface PlayFeedProps {
	hideFuture: boolean;
	replay: boolean;
	trajectory: PlayEvent[];
	selectedGame: Game;
	activeIndex: number | null;
	clickedIndex: number | null;
	expandedPeriods: Record<number, boolean>;
	onTogglePeriod: (period: number) => void;
	onExpandAll: () => void;
	onCollapseAll: () => void;
	onHoverPlay: (index: number | null) => void;
	onSelectPlay: (index: number | null) => void;
}

function PlayProbability({
	play,
	previous,
	away,
	final,
}: {
	play: PlayEvent;
	previous?: PlayEvent;
	away: string;
	final: boolean;
}) {
	if (final) return <span className="text-xs">Final</span>;
	if (!play.prediction)
		return <span className="text-xs text-muted-foreground">Unavailable</span>;
	const change = awayChange(play, previous);
	const qualifier =
		play.alignment === "pregame"
			? "Pregame"
			: play.probabilityState === "carried"
				? "Carried"
				: play.alignment === "event_count"
					? "Approx."
					: play.snapshotSpan && play.snapshotSpan > 1
						? `${play.snapshotSpan} plays`
						: null;
	return (
		<span className="flex flex-wrap items-baseline justify-end gap-x-2 text-xs @md:flex-col @md:items-end">
			<span className="sr-only">
				{away} win probability, {probabilityLabel(play)}{" "}
			</span>
			<span className="font-mono tabular-nums">
				{(play.prediction.away_win_probability * 100).toFixed(1)}%
			</span>
			{change !== null ? (
				<span className="font-mono tabular-nums">
					{change}
					<span aria-hidden="true"> pp</span>
					<span className="sr-only"> percentage points</span>
				</span>
			) : (
				qualifier && (
					<span
						aria-hidden="true"
						className="text-muted-foreground group-aria-pressed:text-inherit"
					>
						{qualifier}
					</span>
				)
			)}
		</span>
	);
}

// Keep the clock, names and probabilities stable while the pointer moves
// between rows or over the chart.
const PlayContent = memo(function PlayContent({
	play,
	previous,
	game,
}: {
	play: PlayEvent;
	previous?: PlayEvent;
	game: Game;
}) {
	const side = playTeam(play, game);
	return (
		<>
			<span className="font-mono text-xs whitespace-nowrap text-muted-foreground group-aria-pressed:text-inherit">
				{playClock(play).replace(" · ", " ")}
			</span>
			<span className="flex items-center gap-1.5 text-xs font-medium">
				{side && (
					<>
						<span
							aria-hidden="true"
							className="size-2 rounded-full"
							style={{ backgroundColor: `var(--${side})` }}
						/>
						{game[side].abbrev}
					</>
				)}
			</span>
			<span
				className={cn(
					"col-span-full row-start-2 min-w-0 wrap-anywhere @md:col-span-1 @md:row-auto",
					play.event_type === "GOAL" && "font-medium",
				)}
			>
				{playText(play)}
			</span>
			<span className="justify-self-end">
				<PlayProbability
					play={play}
					previous={previous}
					away={game.away.abbrev}
					final={isResult(play)}
				/>
			</span>
		</>
	);
});

// A regular scrollIntoView can also move the page and hide the chart.
function reveal(list: HTMLElement, row: HTMLElement) {
	const bounds = list.getBoundingClientRect();
	const rect = row.getBoundingClientRect();
	const header =
		row.parentElement?.previousElementSibling?.getBoundingClientRect().height ??
		0;
	const top = bounds.top + header;
	if (rect.top < top) list.scrollTop += Math.floor(rect.top - top);
	else if (rect.bottom > bounds.bottom)
		list.scrollTop += Math.ceil(rect.bottom - bounds.bottom);
}

function moveFocus(
	event: KeyboardEvent<HTMLButtonElement>,
	list: HTMLElement | null,
) {
	const row = event.currentTarget;
	let target: Element | null | undefined;
	switch (event.key) {
		case "ArrowUp":
			target = row.previousElementSibling;
			break;
		case "ArrowDown":
			target = row.nextElementSibling;
			break;
		case "Home":
			target = row.parentElement?.firstElementChild;
			break;
		case "End":
			target = row.parentElement?.lastElementChild;
			break;
		default:
			return;
	}
	event.preventDefault();
	if (target instanceof HTMLButtonElement && list) {
		target.focus({ preventScroll: true });
		reveal(list, target);
	}
}

export function PlayFeed({
	hideFuture,
	replay,
	trajectory,
	selectedGame,
	activeIndex,
	clickedIndex,
	expandedPeriods,
	onTogglePeriod,
	onExpandAll,
	onCollapseAll,
	onHoverPlay,
	onSelectPlay,
}: PlayFeedProps) {
	const id = useId();
	const scroller = useRef<HTMLDivElement>(null);
	const [goals, setGoals] = useState<{ eventId?: number } | null>(null);
	const selected = clickedIndex === null ? undefined : trajectory[clickedIndex];
	// A chart selection always takes precedence over a filter that hides it.
	const scoringOnly =
		goals !== null &&
		(hideFuture ||
			!selected ||
			selected.event_type === "GOAL" ||
			selected.eventId === goals.eventId);
	// Clearing this selection should leave focus in the full play list.
	if (goals && !scoringOnly) setGoals(null);
	else if (goals?.eventId !== undefined && goals.eventId !== selected?.eventId)
		setGoals({});
	const groups = playGroups(trajectory, scoringOnly);
	const goalCount = scoringOnly ? (groups[0]?.[1].length ?? 0) : 0;
	const canCollapse = groups.some(
		([period]) =>
			period !== selected?.period && expandedPeriods[period] !== false,
	);

	function toggleAll() {
		if (!canCollapse) return onExpandAll();
		if (!selected) return onCollapseAll();
		// Keep the selected period open even after Escape, or the focused
		// button would disappear along with the selection.
		for (const [period] of groups) {
			const open = expandedPeriods[period] !== false;
			if (open !== (period === selected.period)) onTogglePeriod(period);
		}
	}

	// Only committed selections cause a reveal. Observe layout changes from
	// wrapping text, font loading and opening a period above the selection.
	const selectedId = selected?.eventId;
	useLayoutEffect(() => {
		const list = scroller.current;
		if (!list || selectedId === undefined) return;
		const row = list.querySelector<HTMLButtonElement>(
			`[data-group="${scoringOnly ? 0 : selected?.period}"] [data-play="${selectedId}"]`,
		);
		if (!row || !list.firstElementChild) return;
		reveal(list, row);
		// Reposition only when the selected row moves or the viewport changes.
		// Rows appended below it (including live updates) must not steal the reader's place.
		const position = () =>
			row.getBoundingClientRect().top -
			list.getBoundingClientRect().top +
			list.scrollTop;
		let top = position();
		let height = list.clientHeight;
		const observer = new ResizeObserver(() => {
			const next = position();
			if (Math.abs(next - top) > 1 || list.clientHeight !== height)
				reveal(list, row);
			top = next;
			height = list.clientHeight;
		});
		observer.observe(list);
		observer.observe(list.firstElementChild);
		return () => observer.disconnect();
	}, [selectedId, selected?.period, scoringOnly]);

	function renderPlay(index: number, entry: number) {
		const play = trajectory[index];
		const pressed = clickedIndex === index;
		const active = activeIndex === index;
		return (
			<button
				key={play.eventId}
				type="button"
				data-play={play.eventId}
				aria-pressed={pressed}
				tabIndex={index === entry ? 0 : -1}
				aria-describedby={index === entry ? `${id}-keys` : undefined}
				onKeyDown={(event) => moveFocus(event, scroller.current)}
				onPointerMove={(event) => {
					if (event.pointerType === "mouse" && !active) onHoverPlay(index);
				}}
				onPointerLeave={(event) => {
					if (event.pointerType === "mouse" && active) onHoverPlay(null);
				}}
				onClick={() => {
					onHoverPlay(null);
					onSelectPlay(pressed && !hideFuture ? null : index);
				}}
				className={cn(
					"group grid min-h-12 w-full grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 border-b px-1 py-2 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground @md:grid-cols-[5rem_3rem_1fr_4.5rem] @md:px-2",
					active && "bg-muted",
				)}
			>
				<PlayContent
					play={play}
					previous={trajectory[index - 1]}
					game={selectedGame}
				/>
			</button>
		);
	}

	function renderGroup(period: number, indexes: number[]) {
		const pinned = selected?.period === period;
		const open = scoringOnly || pinned || expandedPeriods[period] !== false;
		const first = trajectory[indexes[0]];
		const entry =
			(scoringOnly ? selected?.event_type === "GOAL" : pinned) &&
			clickedIndex !== null
				? clickedIndex
				: indexes[0];
		const listId = `${id}-period-${period}`;
		return (
			<div key={period} data-group={period}>
				{!scoringOnly && (
					<button
						type="button"
						aria-expanded={open}
						aria-controls={listId}
						aria-disabled={pinned}
						onClick={(event) => {
							if (pinned) return;
							const list = scroller.current;
							const group = event.currentTarget.parentElement;
							// A sticky button can be far from its position in the document.
							if (open && list && group) {
								const offset =
									group.getBoundingClientRect().top -
									list.getBoundingClientRect().top;
								if (offset < 0) list.scrollTop += offset;
							}
							onTogglePeriod(period);
						}}
						className="sticky top-0 z-10 flex min-h-11 w-full items-center gap-2 border-b bg-background px-2 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-disabled:hover:bg-background"
					>
						{period <= 3 ? `Period ${period}` : periodLabel(first)}
						<span className="text-xs font-normal text-muted-foreground">
							{indexes.length} {indexes.length === 1 ? "play" : "plays"}
						</span>
						{pinned ? (
							<span className="ml-auto text-xs font-normal text-muted-foreground">
								Selected play
								{!hideFuture && (
									<span className="sr-only">
										. Clear selection to collapse.
									</span>
								)}
							</span>
						) : (
							<ChevronDown
								aria-hidden="true"
								className={cn("ml-auto size-4", !open && "-rotate-90")}
							/>
						)}
					</button>
				)}
				<div id={listId} hidden={!open}>
					{open && indexes.map((index) => renderPlay(index, entry))}
				</div>
			</div>
		);
	}

	return (
		<section
			aria-labelledby={id}
			className="@container flex min-w-0 flex-col lg:[contain:size]"
		>
			<div className="flex min-h-12 items-center justify-between gap-2 border-b">
				<h2
					id={id}
					className="font-serif text-xl italic tracking-tight sm:text-2xl"
				>
					Plays
				</h2>
				<div className="flex gap-1">
					{[false, true].map((goalsOnly) => (
						<button
							key={String(goalsOnly)}
							type="button"
							aria-pressed={scoringOnly === goalsOnly}
							onClick={() => {
								if (
									!hideFuture &&
									!replay &&
									goalsOnly &&
									selected &&
									selected.event_type !== "GOAL"
								)
									onSelectPlay(null);
								// Allow the filter to take effect while the URL clears a non-goal selection.
								setGoals(goalsOnly ? { eventId: selected?.eventId } : null);
							}}
							className="min-h-11 rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground sm:min-h-9"
						>
							{goalsOnly ? "Scoring plays" : "All plays"}
						</button>
					))}
				</div>
			</div>
			<div className="flex min-h-11 items-center justify-between gap-2 border-b text-xs text-muted-foreground">
				{scoringOnly ? (
					<span>
						{goalCount} {goalCount === 1 ? "goal" : "goals"}
					</span>
				) : selected && groups.length === 1 ? (
					<span>
						{trajectory.length} {trajectory.length === 1 ? "play" : "plays"}
					</span>
				) : (
					<button
						type="button"
						onClick={toggleAll}
						className="min-h-11 rounded-md hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
					>
						{canCollapse
							? selected
								? "Collapse others"
								: "Collapse all"
							: "Expand all"}
					</button>
				)}
				<span>{selectedGame.away.abbrev} win probability</span>
			</div>
			<p id={`${id}-keys`} className="sr-only">
				Use the up and down arrow keys to browse plays within a period. Press
				Enter to select{!hideFuture && " or Escape to clear"}.
			</p>
			<div
				ref={scroller}
				key={scoringOnly ? "goals" : "all"}
				className={cn(
					"relative overflow-y-auto [overflow-anchor:none] lg:h-0 lg:max-h-none lg:flex-1",
					scoringOnly ? "max-h-[65svh]" : "max-h-96 scroll-pt-11",
				)}
			>
				<div>
					{!groups.length && (
						<p className="py-4 text-sm text-muted-foreground">
							No scoring plays yet.
						</p>
					)}
					{groups.map(([period, indexes]) => renderGroup(period, indexes))}
				</div>
			</div>
		</section>
	);
}
