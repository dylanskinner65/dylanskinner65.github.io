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
import { DateStrip, EmptyDay } from "@/features/nhl/components/date-strip";
import { TeamLogo } from "@/features/nhl/components/team-logo";
import type { useLiveNhl } from "@/features/nhl/hooks/use-live-nhl";
import type { Game } from "@/features/nhl/types";
import { scheduleLabel } from "@/features/nhl/utils/dates";
import { matchup } from "@/features/nhl/utils/matchup";
import type { nhlLinks } from "@/features/nhl/utils/navigation";
import { cn } from "@/lib/utils";

interface ScheduleProps {
	data: ReturnType<typeof useLiveNhl>;
	links: ReturnType<typeof nhlLinks>;
	split: boolean;
	hideFuture: boolean;
	onSelectDate: (date: string) => void;
	onOpen: (game: Game) => void;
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
	hideFuture,
	links,
	onOpen,
}: Pick<ScheduleProps, "split" | "hideFuture" | "links" | "onOpen"> & {
	game: Game;
	current: boolean;
}) {
	const { live, scores, status, clock, label } = matchup(game, hideFuture);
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
					? "min-h-24 grid-cols-[minmax(0,1fr)_5.25rem] gap-x-2 pl-3"
					: "gap-0.5 @[21rem]:px-3 @[21rem]:py-2.5",
			)}
		>
			<span
				className={cn(
					"flex items-center gap-1 text-xs font-medium tracking-tight text-muted-foreground",
					split
						? "col-start-2 row-span-2 row-start-1 flex-col text-center"
						: "mb-1 min-h-5 flex-wrap justify-between",
				)}
			>
				<span
					className={cn(
						"flex flex-wrap items-center gap-x-1",
						split && "flex-col",
						live && "font-semibold text-foreground",
					)}
				>
					<span>
						{live && (
							<span className="mr-1 inline-block size-1.5 rounded-full bg-success align-middle" />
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
						key={team.abbrev}
						className={cn(
							"col-start-1 flex items-center gap-1.5 text-sm font-semibold",
							split ? "gap-2" : "@[21rem]:gap-2 @[21rem]:text-base",
						)}
					>
						<TeamLogo
							team={team}
							className={cn(
								"scale-[1.35]",
								split ? "size-9" : "size-8 @[21rem]:size-10",
							)}
						/>
						{team.abbrev}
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
	hideFuture,
	onSelectDate,
	onOpen,
	scheduleRef,
}: ScheduleProps) {
	const {
		selectedDate,
		returnGame,
		selectedGameId,
		games,
		empty,
		availableDates,
		isScheduleLoading,
		gameDate,
	} = data;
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
			window.addEventListener("resize", fitList);
			window.addEventListener("scroll", fitList, { passive: true });
			return () => {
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
			<DateStrip selectedDate={selectedDate} onSelectDate={onSelectDate} />
			<div className="flex min-h-12 items-center justify-between">
				<h2 className="font-sans text-sm font-semibold [font-variation-settings:normal]">
					<time dateTime={selectedDate}>{scheduleLabel(selectedDate)}</time>
				</h2>
				<span role="status" className="text-xs text-muted-foreground">
					{isScheduleLoading
						? "Loading schedule…"
						: (games.length > 0 || empty) && (
								<>
									<span className="sr-only">
										{scheduleLabel(selectedDate)},{" "}
									</span>
									{games.length} {games.length === 1 ? "game" : "games"}
								</>
							)}
				</span>
			</div>
			{isScheduleLoading && <Skeleton className="h-24" />}
			{empty && (
				<EmptyDay
					search={links.daySearch}
					onNavigate={(day) => {
						focusDay.current = day;
						onSelectDate(day);
					}}
					selectedDate={selectedDate}
					availableDates={availableDates}
				/>
			)}
			<div
				key={selectedDate}
				ref={games.length ? attachList : undefined}
				className={cn(
					"grid gap-2",
					split ? "overflow-y-auto [scrollbar-width:thin]" : "grid-cols-2",
				)}
			>
				{games.map((game) => (
					<MatchupCard
						key={game.game_id}
						game={game}
						current={game.game_id === selectedGameId}
						split={split}
						hideFuture={hideFuture}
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
