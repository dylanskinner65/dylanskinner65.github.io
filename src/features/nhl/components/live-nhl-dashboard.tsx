import {
	AlertTriangle,
	ArrowLeft,
	ChevronDown,
	RefreshCw,
	Share2,
} from "lucide-react";
import {
	type CSSProperties,
	useEffect,
	useEffectEvent,
	useRef,
	useState,
} from "react";
import {
	Link,
	Navigate,
	useLocation,
	useNavigate,
	useParams,
} from "react-router-dom";
import { useTheme } from "@/components/theme-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { GameSchedule } from "@/features/nhl/components/game-schedule";
import { PlayFeed } from "@/features/nhl/components/play-feed";
import { Replay } from "@/features/nhl/components/replay";
import {
	PregameComparison,
	Scoreboard,
} from "@/features/nhl/components/scoreboard";
import { ShotMap } from "@/features/nhl/components/shot-map";
import { TeamStats } from "@/features/nhl/components/team-stats";
import { WinProbabilityChart } from "@/features/nhl/components/win-probability-chart";
import { useLiveNhl } from "@/features/nhl/hooks/use-live-nhl";
import {
	useScheduleFocus,
	useScheduleLayout,
} from "@/features/nhl/hooks/use-schedule-layout";
import { scheduleLabel } from "@/features/nhl/utils/dates";
import {
	type GameView,
	gamePath,
	isNhlDate,
	NHL_SITE_URL,
	nhlDate,
} from "@/features/nhl/utils/links";
import { puckDrop } from "@/features/nhl/utils/matchup";
import {
	nhlLinks,
	nhlRoute,
	rememberedMoment,
	rememberMoment,
} from "@/features/nhl/utils/navigation";
import {
	isPregame,
	scoreboardState,
	startTime,
} from "@/features/nhl/utils/plays";
import { momentIndex, nextGoal } from "@/features/nhl/utils/replay";
import { nextMatchingShot } from "@/features/nhl/utils/shots";
import { matchupColors } from "@/features/nhl/utils/teams";
import { eventIndex } from "@/features/nhl/utils/timeline";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { cn } from "@/lib/utils";

export function LiveNhlDashboard() {
	const location = useLocation();
	const navigate = useNavigate();
	const [openedOn] = useState(() => nhlDate());
	const { root, split } = useScheduleLayout();
	const route = nhlRoute(useParams(), location, openedOn);
	// A desktop preview is not a game the reader opened on their phone.
	if (!split && !route.linked) route.selectedGameId = null;
	const { view, hideFuture } = route;

	const { resolvedTheme } = useTheme();
	const [isPolling, setIsPolling] = useState(true);
	// Periods are open unless the reader collapsed them.
	const [expandedPeriods, setExpandedPeriods] = useState<
		Record<number, boolean>
	>({});
	const [hovered, setHovered] = useState<{
		gameId: number;
		eventId: number;
	} | null>(null);
	const [shareFeedback, setShareFeedback] = useState("");
	const shareTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

	// Data. The URL decides what is selected; TanStack Query loads, caches and
	// polls it, and drops responses for selections the reader has moved past.
	const data = useLiveNhl({ ...route, split, isPolling });
	const links = nhlLinks(location, route, data);
	const {
		gameDate,
		gameSettled,
		firstId,
		notFound,
		waitingForLink,
		selectedDate,
		selectedGameId,
		gameDetail,
		gameOdds,
		selectedGame,
		isGameLive,
		offline,
		canPoll,
		lastUpdated,
		showSchedule,
		empty,
		isScheduleLoading,
		isRefreshing,
		isGameLoading,
		errorMsg,
		refresh,
	} = data;

	const scheduleOnly = !split && showSchedule;
	const { scheduleRef, gamesRef, rememberOpening, locate } = useScheduleFocus(
		split,
		showSchedule,
		selectedGameId,
		isScheduleLoading,
	);
	const openSchedule = links.scheduleLink(selectedDate, true);

	// Chart and play-log selection. The clicked play lives in the URL (?t=e<eventId>).
	const plays = scheduleOnly ? [] : (gameDetail?.trajectory ?? []);
	const clickedIndex = momentIndex(plays, route.eventId, view, hideFuture);
	const currentEvent =
		clickedIndex === null ? undefined : plays[clickedIndex]?.eventId;
	// A partial feed or a stale cache awaiting a refetch must not erase a
	// shared event before it has had a chance to resolve.
	const resolved =
		plays.length > 0 &&
		(gameSettled || currentEvent === (route.eventId ?? undefined));
	useEffect(() => {
		if (resolved && selectedGameId !== null)
			rememberMoment(selectedGameId, hideFuture, currentEvent);
	}, [resolved, selectedGameId, hideFuture, currentEvent]);
	const visiblePlays = hideFuture
		? plays.slice(0, (clickedIndex ?? -1) + 1)
		: plays;
	const hoveredIndex =
		hovered?.gameId === selectedGameId
			? eventIndex(visiblePlays, hovered.eventId)
			: null;
	const activeIndex = hoveredIndex ?? clickedIndex;
	const setHoveredIndex = (index: number | null) => {
		const play = index === null ? null : plays[index];
		if (!play || selectedGameId === null) {
			setHovered(null);
		} else if (hoveredIndex !== index) {
			setHovered({ gameId: selectedGameId, eventId: play.eventId });
		}
	};
	const setSelection = (
		index: number | null,
		nextView: GameView,
		hidden = hideFuture,
	) => {
		if (!selectedGame) return;
		setHovered(null);
		const selected =
			hidden === hideFuture
				? (index ?? momentIndex(plays, null, nextView, hidden))
				: momentIndex(
						plays,
						rememberedMoment(selectedGame.game_id, hidden) ?? null,
						nextView,
						hidden,
					);
		const event = selected === null ? undefined : plays[selected];
		if (event && expandedPeriods[event.period] === false)
			setExpandedPeriods((prev) => ({ ...prev, [event.period]: true }));
		navigate(links.gameTarget(selectedGame, nextView, event?.eventId, hidden), {
			replace: true,
			preventScrollReset: true,
			state: { ...links.state, mobileSchedule: false },
		});
	};

	const setClickedIndex = (index: number | null) => {
		if (index === null && hideFuture) return setHovered(null);
		setSelection(
			index,
			index === null && view === "replay" ? "timeline" : view,
		);
	};
	const clearMoment = useEffectEvent((event: KeyboardEvent) => {
		if (event.key !== "Escape" || event.defaultPrevented) return;
		if (scheduleOnly) {
			if (links.resumeLink) {
				const { to, ...options } = links.resumeLink;
				navigate(to, options);
			}
			return;
		}
		if (
			split &&
			gameDate &&
			gameDate !== selectedDate &&
			!(
				event.target instanceof Element &&
				event.target.closest('[role="slider"]')
			)
		) {
			showInSchedule();
			return;
		}
		if (
			split &&
			event.target instanceof Node &&
			scheduleRef.current?.contains(event.target)
		)
			return;
		if (clickedIndex !== null && view !== "replay" && !hideFuture)
			setClickedIndex(null);
		else if (!split && !waitingForLink) {
			const { to, ...options } = openSchedule;
			navigate(to, options);
		} else setHovered(null);
	});
	useEffect(() => {
		document.addEventListener("keydown", clearMoment);
		return () => document.removeEventListener("keydown", clearMoment);
	}, []);

	const togglePeriod = (period: number) =>
		setExpandedPeriods((prev) => ({
			...prev,
			[period]: prev[period] === false,
		}));
	const collapseAllPeriods = () =>
		setExpandedPeriods(
			Object.fromEntries(
				(gameDetail?.trajectory ?? []).map((play) => [play.period, false]),
			),
		);

	// Replacing the current entry keeps day stepping and scrubbing out of
	// Back history. Each explicit game switch gets its own entry.
	const handleDateChange = (day: string) => {
		if (!isNhlDate(day)) return;
		const { to, ...options } = links.scheduleLink(day);
		navigate(to, options);
	};
	function showInSchedule() {
		if (!gameDate) return;
		locate.current = true;
		handleDateChange(gameDate);
	}

	let redirect = null;
	if (route.invalidDate) {
		redirect = (
			<Navigate to={`/live-nhl${links.daySearch}${location.hash}`} replace />
		);
	} else if (firstId !== undefined) {
		redirect = (
			<Navigate
				to={location}
				state={{ ...links.state, initialGameId: firstId }}
				replace
			/>
		);
	} else if (
		!scheduleOnly &&
		selectedGame &&
		(route.linked || clickedIndex !== null)
	) {
		const target = links.gameTarget(
			selectedGame,
			view,
			resolved ? currentEvent : (route.eventId ?? undefined),
			hideFuture,
		);
		if (
			target.pathname !== location.pathname ||
			target.search !== location.search
		)
			redirect = <Navigate to={target} state={links.state} replace />;
	}
	const gameTitle =
		!scheduleOnly && selectedGame
			? `${selectedGame.away.abbrev} at ${selectedGame.home.abbrev}, ${gameDate && scheduleLabel(gameDate, false)} | Live NHL Predictions`
			: "Live NHL Predictions | Dylan Skinner";
	useDocumentMeta({
		title: gameTitle,
		description:
			"Live NHL game predictions powered by a machine learning model built by Dylan Skinner.",
	});
	const flashShareFeedback = (message: string) => {
		clearTimeout(shareTimer.current);
		setShareFeedback(message);
		shareTimer.current = setTimeout(() => setShareFeedback(""), 2500);
	};
	const shareGame = async (moment: boolean) => {
		if (!selectedGame || !gameDetail) return;
		const index = moment || hideFuture ? clickedIndex : null;
		const event = index === null ? undefined : gameDetail.trajectory[index];
		const state = scoreboardState(selectedGame, gameDetail, index, isGameLive);
		const url =
			NHL_SITE_URL +
			gamePath(
				selectedGame.game_id,
				selectedGame.away.abbrev,
				selectedGame.home.abbrev,
				event?.eventId,
				view,
				hideFuture,
			);
		const text =
			!moment && view === "replay"
				? `${selectedGame.away.abbrev} at ${selectedGame.home.abbrev} · NHL replay`
				: state.upcoming
					? `${selectedGame.away.abbrev} at ${selectedGame.home.abbrev}, ${startTime(selectedGame)}`
					: `${selectedGame.away.abbrev} ${state.away}, ${selectedGame.home.abbrev} ${state.home} (${state.clock}${state.remaining ? " left" : ""}), win probability on dylanskinner.dev`;
		try {
			if (navigator.share)
				await navigator.share({ title: gameTitle, text, url });
			else {
				await navigator.clipboard.writeText(url);
				flashShareFeedback("Copied");
			}
		} catch (error) {
			if (!(error instanceof DOMException && error.name === "AbortError"))
				flashShareFeedback("Unable to share. Copy the address bar URL.");
		}
	};

	const colors = selectedGame && matchupColors(selectedGame, resolvedTheme);
	const hasPlays = plays.length > 0;
	const compactTimeline = view === "timeline" && hasPlays;
	const upcoming = selectedGame && isPregame(selectedGame) && !hasPlays;
	const unverified =
		gameDetail &&
		((gameDetail.pregame && !gameDetail.pregame.prediction_source) ||
			visiblePlays.some(
				({ prediction }) => prediction && !prediction.prediction_source,
			));

	const unavailable = hideFuture && !hasPlays && !upcoming;
	const refreshedAt = new Date(lastUpdated);
	const caption = gameDate && selectedGame && (
		<div
			className={cn(
				"flex items-center justify-between gap-2 text-xs text-muted-foreground",
				split ? "min-h-10" : "h-4 translate-y-1",
			)}
		>
			<time className="shrink-0" dateTime={selectedGame.start_time}>
				{scheduleLabel(gameDate)} · {puckDrop(selectedGame)}
			</time>
			{split && gameDate !== selectedDate ? (
				<Button variant="link" size="sm" onClick={showInSchedule}>
					Show in schedule
				</Button>
			) : (
				<span className="truncate">{selectedGame.venue}</span>
			)}
		</div>
	);
	// Reserve the full update row (or its slot beside the views) even when
	// the current slate has nothing to poll.
	const updates = (
		<div
			className={cn(
				"flex min-h-11 flex-wrap items-center gap-x-2 text-xs text-muted-foreground",
				split &&
					"order-last w-full @[56rem]/dashboard:order-none @[56rem]/dashboard:w-80",
			)}
		>
			{lastUpdated > 0 && !isGameLoading && (
				<span>
					Updated{" "}
					<time className="font-mono" dateTime={refreshedAt.toISOString()}>
						{refreshedAt.toLocaleTimeString("en-US", {
							timeZone: "America/New_York",
							timeZoneName: "short",
							hour: "2-digit",
							minute: "2-digit",
							second: "2-digit",
						})}
					</time>
				</span>
			)}
			{canPoll && (
				<Button
					size="sm"
					variant="muted"
					className="ml-auto min-h-11 w-20 justify-start min-[376px]:w-36"
					onClick={() => {
						if (!isPolling && !offline) refresh();
						setIsPolling(!isPolling);
					}}
				>
					{isPolling ? "Pause" : "Resume"}
					<span className="sr-only min-[376px]:not-sr-only"> updates</span>
				</Button>
			)}
		</div>
	);
	const refreshButton = !errorMsg &&
		!isGameLoading &&
		(selectedGame || empty || data.games.length > 0) && (
			<Button
				className="ml-auto min-h-11"
				size="sm"
				variant="muted"
				onClick={refresh}
				disabled={isRefreshing}
				aria-label="Refresh"
				title="Refresh"
			>
				<RefreshCw className={isRefreshing ? "motion-safe:animate-spin" : ""} />
				<span className="hidden sm:inline">Refresh</span>
			</Button>
		);
	return (
		<div
			ref={root}
			// A short loading or pregame panel mustn't remove a classic scrollbar
			// and change the dashboard width or cross the split threshold.
			// Radix compensates for the scrollbar with a body margin while a
			// dialog is open. Hide the root scrollbar then to avoid double spacing.
			className="@container/dashboard [html:has(&)]:overflow-y-scroll [html:has(body[data-scroll-locked]_&)]:overflow-y-hidden"
			style={
				{ "--away": colors?.away, "--home": colors?.home } as CSSProperties
			}
		>
			{redirect}
			<header className="-mt-6 mb-1 flex flex-wrap items-center justify-between gap-1 sm:mt-0 sm:mb-4">
				<h1 className="font-serif text-3xl italic tracking-tight sm:text-4xl">
					Live NHL
				</h1>
				{!scheduleOnly && (
					<fieldset
						disabled={!hasPlays}
						className={cn(
							"order-last flex w-full rounded-lg bg-muted p-1 @[41rem]/dashboard:order-none @[41rem]/dashboard:w-auto",
							!hasPlays && !isGameLoading && "opacity-50",
						)}
					>
						<legend className="sr-only">
							Game view{!hasPlays && " · Available when plays arrive"}
						</legend>
						{(["timeline", "replay", "shots"] as const).map((option) => (
							<button
								key={option}
								type="button"
								aria-pressed={view === option && (hasPlays || isGameLoading)}
								onClick={() => setSelection(clickedIndex, option)}
								className="min-h-11 flex-1 rounded-md px-2 sm:px-3 text-sm font-medium whitespace-nowrap text-muted-foreground enabled:hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:text-foreground"
							>
								{option === "timeline"
									? "Timeline"
									: option === "replay"
										? "Replay"
										: "Shot map"}
							</button>
						))}
					</fieldset>
				)}
				{split && updates}
				{showSchedule ? (
					<button
						type="button"
						role="switch"
						aria-checked={hideFuture}
						onClick={() => {
							setHovered(null);
							const { to, ...options } = links.scoreLink();
							navigate(to, options);
						}}
						className="group flex min-h-11 items-center gap-2 rounded-md text-sm text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
					>
						Hide scores
						<span className="w-8 rounded-full bg-muted-foreground p-1 group-aria-checked:bg-primary">
							<span className="block size-3 rounded-full bg-card group-aria-checked:translate-x-3" />
						</span>
					</button>
				) : (
					<Link
						{...openSchedule}
						ref={gamesRef}
						className="flex min-h-11 w-38 items-center gap-1 rounded-md border bg-card px-2 text-sm font-medium text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
					>
						<ArrowLeft className="size-4" aria-hidden="true" />
						Games
						{!waitingForLink && (
							<>
								{" "}
								·{" "}
								<time dateTime={selectedDate}>
									{scheduleLabel(selectedDate, false)}
								</time>
							</>
						)}
					</Link>
				)}
			</header>

			{errorMsg && (
				<Alert className="mb-4">
					<AlertTriangle />
					<AlertDescription>
						<p>
							{errorMsg}{" "}
							{selectedGame &&
								!scheduleOnly &&
								"Showing the last available game data."}
						</p>
						{waitingForLink && (
							<Button
								size="sm"
								variant="link"
								onClick={() => handleDateChange(selectedDate)}
							>
								Today’s games
							</Button>
						)}
						{!offline && (
							<Button
								size="sm"
								variant="outline"
								onClick={refresh}
								disabled={isRefreshing}
							>
								{isRefreshing ? "Retrying…" : "Retry"}
							</Button>
						)}
					</AlertDescription>
				</Alert>
			)}
			{notFound && (
				<Alert className="mb-4">
					<AlertTriangle />
					<AlertDescription>
						Game not found. Choose another game from the schedule.
					</AlertDescription>
				</Alert>
			)}

			<div
				className={cn(
					split &&
						"grid grid-cols-[clamp(15rem,30%,20rem)_minmax(0,1fr)] items-start gap-5 @[56rem]/dashboard:gap-7",
				)}
			>
				{showSchedule && !waitingForLink && (
					<div className={cn("min-w-0", split && "sticky top-4")}>
						<GameSchedule
							data={data}
							links={links}
							split={split}
							hideFuture={hideFuture}
							scheduleRef={scheduleRef}
							onSelectDate={handleDateChange}
							onOpen={(game) => {
								setHovered(null);
								if (
									split &&
									game.game_id !== selectedGameId &&
									root.current &&
									root.current.getBoundingClientRect().top < 0
								)
									root.current.scrollIntoView({ block: "start" });
								rememberOpening(game);
							}}
						/>
						{(scheduleOnly || !selectedGame) && (
							<div className="mt-1 flex flex-wrap items-center">
								{!split && updates}
								{refreshButton}
							</div>
						)}
					</div>
				)}
				{!scheduleOnly && (
					<div
						className={cn("@container/detail min-w-0", split && "col-start-2")}
					>
						{(isGameLoading || (isScheduleLoading && !selectedGame)) && (
							<div role="status" className="-mx-2 sm:mx-0">
								<span className="sr-only">Loading game…</span>
								<Skeleton className="h-36 w-full" />
							</div>
						)}

						{gameDetail && selectedGame && unavailable && (
							<>
								{caption}
								<div className="mt-2 flex flex-wrap items-center gap-2 border-y py-4 text-sm">
									Play-by-play unavailable. The score is hidden.
									<Button
										variant="link"
										onClick={() => setSelection(null, view, false)}
									>
										Show game
									</Button>
								</div>
							</>
						)}
						{gameDetail && selectedGame && !unavailable && (
							<Card
								size="flush"
								className="@container -mx-2 px-2 sm:mx-0 sm:px-4 @[36rem]/detail:px-6"
							>
								{caption}
								<Scoreboard
									compact={compactTimeline}
									gameDetail={gameDetail}
									selectedGame={selectedGame}
									activeIndex={activeIndex}
									isGameLive={isGameLive}
								/>
								{view === "replay" && clickedIndex !== null && (
									<Replay
										key={`replay-${selectedGame.game_id}`}
										game={selectedGame}
										plays={visiblePlays}
										index={clickedIndex}
										activeIndex={activeIndex ?? clickedIndex}
										hideFuture={hideFuture}
										onSelectPlay={setClickedIndex}
										reveal={
											hideFuture && clickedIndex < plays.length - 1
												? {
														goal: nextGoal(plays, clickedIndex),
														play: clickedIndex + 1,
													}
												: null
										}
									/>
								)}
								{view === "shots" && hasPlays && (
									<ShotMap
										game={selectedGame}
										trajectory={visiblePlays}
										activeIndex={clickedIndex}
										previewIndex={hoveredIndex}
										onSelectPlay={setClickedIndex}
										allowFullGame={!hideFuture}
										findNextAttempt={
											hideFuture && clickedIndex !== null
												? (accept) =>
														nextMatchingShot(
															selectedGame,
															plays,
															clickedIndex,
															accept,
														)
												: undefined
										}
									/>
								)}
								{upcoming ? (
									<div className="border-t">
										<PregameComparison
											game={selectedGame}
											detail={gameDetail}
											odds={gameOdds}
										/>
									</div>
								) : (
									<WinProbabilityChart
										view={view}
										gameDetail={gameDetail}
										selectedGame={selectedGame}
										activeIndex={activeIndex}
										key={selectedGame.game_id}
										clickedIndex={clickedIndex}
										isGameLive={isGameLive}
										hideFuture={hideFuture}
										onToggleFuture={() =>
											setSelection(clickedIndex, view, !hideFuture)
										}
										onHoverPlay={setHoveredIndex}
										onSelectPlay={setClickedIndex}
									/>
								)}
								{unverified && (
									<p className="border-t py-3 text-xs leading-relaxed text-muted-foreground">
										{upcoming
											? "The source of the pregame estimate is unverified."
											: isGameLive || hideFuture
												? "Some predictions have an unverified source."
												: "Some predictions have an unverified source and may have been reconstructed after the game."}
									</p>
								)}
							</Card>
						)}

						<div className="flex flex-wrap items-center gap-x-1 gap-y-2 py-2">
							{gameDetail && selectedGame && !unavailable && (
								<>
									{!hideFuture && (
										<Button
											size="sm"
											variant="muted"
											onClick={() => shareGame(false)}
										>
											<Share2 />
											Share
										</Button>
									)}
									{clickedIndex !== null && (
										<>
											<Button
												size="sm"
												className="min-h-11"
												variant="muted"
												onClick={() => shareGame(true)}
											>
												Share this moment
											</Button>
											{!hideFuture && (
												<Button
													size="sm"
													className="min-h-11"
													variant="link"
													onClick={() => setClickedIndex(null)}
												>
													{isGameLive ? "Return to live" : "Clear selection"}
												</Button>
											)}
										</>
									)}
									<span role="status" className="text-xs">
										{shareFeedback}
									</span>
								</>
							)}
							{selectedGame && refreshButton}
						</div>
						{!split && updates}
						{gameDetail && selectedGame && !upcoming && !unavailable && (
							<>
								{(gameOdds || gameDetail.pregame) && (
									<details className="group border-t">
										<summary className="flex min-h-10 w-fit cursor-pointer items-center gap-1 text-xs text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">
											Pregame model and odds{" "}
											<ChevronDown
												aria-hidden="true"
												className="size-4 group-open:rotate-180"
											/>
										</summary>
										<PregameComparison
											game={selectedGame}
											detail={gameDetail}
											odds={gameOdds}
										/>
									</details>
								)}
								{hasPlays && (
									<div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-5 @[44rem]/detail:gap-8">
										<PlayFeed
											replay={view === "replay"}
											hideFuture={hideFuture}
											trajectory={visiblePlays}
											key={selectedGame.game_id}
											selectedGame={selectedGame}
											activeIndex={activeIndex}
											clickedIndex={clickedIndex}
											expandedPeriods={expandedPeriods}
											onTogglePeriod={togglePeriod}
											onExpandAll={() => setExpandedPeriods({})}
											onCollapseAll={collapseAllPeriods}
											onHoverPlay={setHoveredIndex}
											onSelectPlay={setClickedIndex}
										/>
										<TeamStats
											gameDetail={gameDetail}
											selectedGame={selectedGame}
											activeIndex={activeIndex}
										/>
									</div>
								)}
							</>
						)}
					</div>
				)}
			</div>
		</div>
	);
}
