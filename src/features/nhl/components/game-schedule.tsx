import { ArrowLeft, Check } from "lucide-react";
import {
	type KeyboardEvent,
	type RefObject,
	useCallback,
	useLayoutEffect,
	useRef,
} from "react";
import { Link } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { DateStrip, NearbyGames } from "@/features/nhl/components/date-strip";
import { TeamLogo } from "@/features/nhl/components/team-logo";
import type { useLiveNhl } from "@/features/nhl/hooks/use-live-nhl";
import type { Game } from "@/features/nhl/types";
import { scheduleSummary, syncLabel } from "@/features/nhl/utils/calendar";
import { scheduleLabel } from "@/features/nhl/utils/dates";
import { matchup } from "@/features/nhl/utils/matchup";
import type { nhlLinks } from "@/features/nhl/utils/navigation";
import { teamNickname } from "@/features/nhl/utils/teams";
import { cn } from "@/lib/utils";

interface ScheduleProps {
	data: ReturnType<typeof useLiveNhl>;
	links: ReturnType<typeof nhlLinks>;
	split: boolean;
	onSelectDate: (date: string) => void;
	onOpen: (game: Game) => void;
	onReturn: () => void;
	scheduleRef: RefObject<HTMLElement | null>;
}

function moveFocus(event: KeyboardEvent<HTMLAnchorElement>, split: boolean) {
	const cards = event.currentTarget.parentElement?.querySelectorAll("a");
	if (!cards) return;
	const index = Array.from(cards).indexOf(event.currentTarget);
	const step = split ? 1 : 2;
	const targets: Record<string, number> = {
		ArrowLeft: index - 1,
		ArrowRight: index + 1,
		ArrowUp: index - step,
		ArrowDown: index + step,
		Home: 0,
		End: cards.length - 1,
	};
	if (
		!Object.hasOwn(targets, event.key) ||
		event.altKey ||
		event.metaKey ||
		event.ctrlKey
	)
		return;
	event.preventDefault();
	const target = cards[targets[event.key]];
	target?.focus({ preventScroll: true });
	target?.scrollIntoView({ block: "nearest" });
}

function MatchupCard({
	game,
	current,
	split,
	links,
	onOpen,
}: Pick<ScheduleProps, "split" | "links" | "onOpen"> & {
	game: Game;
	current: boolean;
}) {
	const { live, scores, status, clock, label } = matchup(game);
	return (
		<Link
			{...links.gameLink(game)}
			data-game-id={game.game_id}
			aria-current={current || undefined}
			aria-label={label}
			onClick={(event) => {
				if (
					event.button === 0 &&
					!event.metaKey &&
					!event.ctrlKey &&
					!event.shiftKey &&
					!event.altKey
				)
					onOpen(game);
			}}
			onKeyDown={(event) => moveFocus(event, split)}
			className={cn(
				"grid touch-manipulation items-center rounded-xl border bg-card p-2 hover:border-primary/60 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring aria-[current=true]:border-primary aria-[current=true]:bg-accent aria-[current=true]:ring-1 aria-[current=true]:ring-inset aria-[current=true]:ring-primary",
				split
					? "min-h-20 grid-cols-[minmax(0,1fr)_4.75rem] gap-x-1 pl-2.5"
					: "gap-0.5 @[21rem]:px-3 @[21rem]:py-2.5",
			)}
		>
			<span
				className={cn(
					"flex items-center gap-1 text-xs font-medium tracking-tight text-muted-foreground",
					split
						? "col-start-2 row-span-2 row-start-1 flex-col items-end text-right"
						: "mb-1 min-h-5 flex-wrap justify-between",
				)}
			>
				<span
					className={cn(
						"flex flex-wrap items-center gap-x-1",
						split && "flex-col items-end",
						live && "font-semibold text-foreground",
					)}
				>
					<span className="flex items-center gap-1">
						{live && (
							<span
								aria-hidden="true"
								className="size-1.5 shrink-0 rounded-full bg-success"
							/>
						)}
						{status}
					</span>
					{clock && <span className="tabular-nums">{clock}</span>}
				</span>
				{current && (
					<span className="flex items-center gap-0.5 text-primary">
						<Check className="size-4" aria-hidden="true" />
						{split && "Viewing"}
					</span>
				)}
			</span>
			{[game.away, game.home].map((team, i) => {
				const opponent = i === 0 ? game.home : game.away;
				return (
					<span
						key={i === 0 ? "away" : "home"}
						className={cn(
							"col-start-1 flex items-center gap-1.5 text-sm font-semibold",
							split ? "min-w-0" : "@[21rem]:gap-2 @[21rem]:text-base",
						)}
					>
						{team.abbrev === "TBD" ? (
							<span aria-hidden="true" className="size-7" />
						) : (
							<TeamLogo
								team={team}
								className={cn(
									"scale-[1.35]",
									split ? "h-7 w-8" : "size-7 @[21rem]:size-8",
								)}
							/>
						)}
						{split ? (
							<>
								<span className="@[18rem]:hidden">{team.abbrev}</span>
								<span className="hidden @[18rem]:inline">
									{teamNickname(team)}
								</span>
							</>
						) : (
							team.abbrev
						)}
						{scores && (
							<span
								className={cn(
									"ml-auto font-mono text-base tabular-nums",
									!split && "@[21rem]:text-xl",
									team.score > opponent.score
										? "font-bold"
										: "font-medium text-muted-foreground",
								)}
							>
								{team.score}
							</span>
						)}
					</span>
				);
			})}
		</Link>
	);
}

export function GameSchedule({
	data,
	links,
	split,
	onSelectDate,
	onOpen,
	onReturn,
	scheduleRef,
}: ScheduleProps) {
	const {
		selectedDate,
		returnGame,
		selectedGameId,
		games,
		showNearby,
		slateError,
		availableDates,
		calendar,
		status,
		nearbyError,
		gameDate,
	} = data;
	const { row, failed, missing } = calendar.coverage(selectedDate);
	const expected = row?.game_count;
	let notice: string | undefined;
	if (slateError)
		notice = games.length
			? "Couldn’t update games. Showing the last available list."
			: "Couldn’t load the game list. Try refreshing.";
	else if (failed || missing)
		notice = games.length
			? "Calendar unavailable. The game list may be incomplete."
			: "Calendar unavailable. We can’t confirm whether there are games on this date.";
	else if (status === "unavailable")
		notice = "Schedule unavailable for this day.";
	else if (status === "stale") notice = "The schedule may be out of date.";
	else if (status === "partial")
		notice = !row?.synced_at
			? "These listings may be incomplete."
			: "The game list and calendar don’t match yet.";
	const header = useRef<HTMLDivElement>(null);
	const list = useRef<HTMLDivElement>(null);
	const focusDay = useRef<string>(null);
	// While the page header is visible the first matchup sits farther down
	// than it does once the sidebar sticks. Keep the last row reachable in
	// both positions without scrolling the game out of view.
	const attachList = useCallback(
		(node: HTMLDivElement | null) => {
			list.current = node;
			if (!split || !node) return;
			const fitList = () => {
				node.style.maxHeight = `max(8rem, calc(100dvh - ${Math.ceil(node.getBoundingClientRect().top)}px - 1rem))`;
			};
			fitList();
			const observer = new ResizeObserver(fitList);
			if (header.current) observer.observe(header.current);
			window.addEventListener("resize", fitList);
			window.addEventListener("scroll", fitList, { passive: true });
			return () => {
				observer.disconnect();
				window.removeEventListener("resize", fitList);
				window.removeEventListener("scroll", fitList);
				node.style.removeProperty("max-height");
			};
		},
		[split],
	);
	useLayoutEffect(() => {
		if (focusDay.current !== selectedDate) return;
		focusDay.current = null;
		scheduleRef.current
			?.querySelector<HTMLButtonElement>("button[aria-pressed=true]")
			?.focus();
	}, [selectedDate, scheduleRef]);
	const current = games.find(
		(game) => game.game_id === selectedGameId,
	)?.game_id;
	useLayoutEffect(() => {
		if (!split || current === undefined || !list.current) return;
		const card = list.current.querySelector<HTMLElement>(
			`[data-game-id="${current}"]`,
		);
		if (!card) return;
		const bounds = list.current.getBoundingClientRect();
		const rect = card.getBoundingClientRect();
		if (rect.top < bounds.top) list.current.scrollTop += rect.top - bounds.top;
		else if (rect.bottom > bounds.bottom)
			list.current.scrollTop += rect.bottom - bounds.bottom;
	}, [split, current]);

	return (
		<nav
			ref={scheduleRef}
			aria-label="NHL schedule"
			className="@container min-w-0"
		>
			<div ref={header}>
				<DateStrip
					calendar={calendar}
					listed={games.length}
					selectedDate={selectedDate}
					onSelectDate={onSelectDate}
				/>
				<div className="flex min-h-14 flex-wrap items-center justify-between content-center gap-y-0.5 py-2">
					<h2 className="font-sans text-sm font-semibold [font-variation-settings:normal]">
						<time dateTime={selectedDate}>{scheduleLabel(selectedDate)}</time>
					</h2>
					<span role="status" className="text-xs text-muted-foreground">
						<span className="sr-only">{scheduleLabel(selectedDate)}, </span>
						{scheduleSummary(status, games.length, expected)}
					</span>
					{row?.synced_at && Number.isFinite(Date.parse(row.synced_at)) && (
						<time
							dateTime={row.synced_at}
							className="w-full text-xs text-muted-foreground"
						>
							{syncLabel(row.synced_at)}
						</time>
					)}
				</div>
				{split && returnGame && gameDate && gameDate !== selectedDate && (
					<button
						type="button"
						onClick={onReturn}
						className="mx-auto flex min-h-11 items-center gap-1 rounded-md text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
					>
						<ArrowLeft className="size-4" aria-hidden="true" />
						{returnGame.away.abbrev} at {returnGame.home.abbrev} ·{" "}
						{scheduleLabel(gameDate, false)}
					</button>
				)}
				{status === "loading" && !games.length && <Skeleton className="h-24" />}
				{notice && (
					<p role="status" className="pb-3 text-sm text-muted-foreground">
						{notice}
					</p>
				)}
				{nearbyError && (
					<p role="status" className="pb-3 text-sm text-muted-foreground">
						Couldn’t load nearby game dates.
					</p>
				)}
				{showNearby && (
					<NearbyGames
						confirmed={status === "empty"}
						search={links.daySearch}
						onNavigate={(day) => {
							focusDay.current = day;
							onSelectDate(day);
						}}
						selectedDate={selectedDate}
						availableDates={availableDates}
					/>
				)}
			</div>
			<div
				key={selectedDate}
				ref={games.length ? attachList : undefined}
				className={cn(
					"grid gap-2",
					split
						? "overflow-y-auto overscroll-contain [scrollbar-width:thin]"
						: "grid-cols-2",
				)}
			>
				{games.map((game) => (
					<MatchupCard
						key={game.game_id}
						game={game}
						current={game.game_id === selectedGameId}
						split={split}
						links={links}
						onOpen={onOpen}
					/>
				))}
			</div>
			{!split && links.resumeLink && (
				<Link
					{...links.resumeLink}
					className="mt-2 flex min-h-11 items-center justify-center gap-2 rounded-md text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
				>
					<ArrowLeft className="size-4" aria-hidden="true" />
					Return to{" "}
					{returnGame
						? `${returnGame.away.abbrev} at ${returnGame.home.abbrev}`
						: "game"}
					{gameDate &&
						gameDate !== selectedDate &&
						` · ${scheduleLabel(gameDate, false)}`}
				</Link>
			)}
		</nav>
	);
}
