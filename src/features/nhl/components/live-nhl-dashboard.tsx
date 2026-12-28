import {
	AlertTriangle,
	ArrowLeft,
	ChevronDown,
	RefreshCw,
	Share2,
} from "lucide-react";
import {
	type CSSProperties,
	useCallback,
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
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { GameSchedule } from "@/features/nhl/components/game-schedule";
import { MissingPlay } from "@/features/nhl/components/missing-play";
import { OnTheIce } from "@/features/nhl/components/on-the-ice";
import { PlayFeed } from "@/features/nhl/components/play-feed";
import { ArchivedForecasts, Pregame } from "@/features/nhl/components/pregame";
import { Replay } from "@/features/nhl/components/replay";
import {
	PregameComparison,
	Scoreboard,
} from "@/features/nhl/components/scoreboard";
import { ShotMap } from "@/features/nhl/components/shot-map";
import { TeamStats } from "@/features/nhl/components/team-stats";
import { WinProbabilityChart } from "@/features/nhl/components/win-probability-chart";
import { useForecasts } from "@/features/nhl/hooks/use-forecasts";
import { useLiveNhl } from "@/features/nhl/hooks/use-live-nhl";
import {
	useScheduleFocus,
	useScheduleLayout,
} from "@/features/nhl/hooks/use-schedule-layout";
import { checkedTime, scheduleLabel } from "@/features/nhl/utils/dates";
import {
	type GameView,
	gamePath,
	isNhlDate,
	type Moment,
	NHL_SITE_URL,
	nhlDate,
} from "@/features/nhl/utils/links";
import { puckDrop, scheduleException } from "@/features/nhl/utils/matchup";
import {
	nhlLinks,
	nhlRoute,
	rememberMoment,
} from "@/features/nhl/utils/navigation";
import {
	isPregame,
	scoreboardState,
	startTime,
} from "@/features/nhl/utils/plays";
import { comparisonModel } from "@/features/nhl/utils/predictions";
import { momentIndex } from "@/features/nhl/utils/replay";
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
	const { view } = route;

	const { resolvedTheme } = useTheme();
	const [isPolling, setIsPolling] = useState(true);
	const refreshRef = useRef<HTMLButtonElement>(null);
	// A final score can retire Pause while the reader is using it.
	const pollingRef = useCallback((button: HTMLButtonElement | null) => {
		if (!button) return;
		return () => {
			if (document.activeElement === button)
				refreshRef.current?.focus({ preventScroll: true });
		};
	}, []);
	// Periods are open unless the reader collapsed them.
	const [expandedPeriods, setExpandedPeriods] = useState<
		Record<number, boolean>
	>({});
	const views = useRef<HTMLFieldSetElement>(null);
	const ice = useRef<HTMLDivElement>(null);
	const [hovered, setHovered] = useState<{
		gameId: number;
		eventId: number;
		iceHeight?: number;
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
		isScheduleLoading,
		isRefreshing: refreshingGame,
		isGameLoading,
		errorMsg,
	} = data;

	const scheduleOnly = !split && showSchedule;
	const forecasts = useForecasts(
		scheduleOnly ? undefined : selectedGame,
		isPolling && !offline,
	);
	const isRefreshing = refreshingGame || forecasts.isFetching;
	function refresh() {
		data.refresh();
		if (!scheduleOnly && selectedGame) forecasts.refetch();
	}
	const { scheduleRef, gamesRef, rememberOpening, locate } = useScheduleFocus(
		split,
		showSchedule,
		selectedGameId,
		isScheduleLoading,
	);
	const openSchedule = links.scheduleLink(selectedDate, true);

	// Chart and play-log selection. The clicked play lives in the URL (?t=e<eventId>).
	const plays = scheduleOnly ? [] : (gameDetail?.trajectory ?? []);
	const clickedIndex = momentIndex(plays, route.eventId, view);
	const currentEvent =
		clickedIndex === null ? undefined : plays[clickedIndex]?.eventId;
	// The link keeps a play that isn't in the feed until the reader chooses
	// another. It can arrive late, or come back after a correction.
	const missing =
		!scheduleOnly &&
		gameDetail !== undefined &&
		route.eventId !== null &&
		clickedIndex === null;
	const request = `${selectedGameId} ${route.eventId}`;
	// Cached plays can be behind, so wait for one answer before calling the play
	// missing. Later polls keep that answer up instead of flickering.
	const [checkedRequest, setCheckedRequest] = useState("");
	if (missing && !data.isGameFetching && checkedRequest !== request)
		setCheckedRequest(request);
	const resolved =
		plays.length > 0 &&
		!missing &&
		(gameSettled || currentEvent === (route.eventId ?? undefined));
	useEffect(() => {
		if (resolved && selectedGameId !== null)
			rememberMoment(selectedGameId, currentEvent);
	}, [resolved, selectedGameId, currentEvent]);
	const hoveredIndex =
		hovered?.gameId === selectedGameId
			? eventIndex(plays, hovered.eventId)
			: null;
	const activeIndex = hoveredIndex ?? clickedIndex;
	const setHoveredIndex = (index: number | null, fromFeed = false) => {
		const play = index === null ? null : plays[index];
		if (!play || selectedGameId === null) {
			setHovered(null);
		} else if (hoveredIndex !== index) {
			// A shorter preview (especially a missing lineup) must not move
			// the feed out from under the pointer that triggered it.
			setHovered({
				gameId: selectedGameId,
				eventId: play.eventId,
				iceHeight: fromFeed
					? ice.current?.getBoundingClientRect().height
					: undefined,
			});
		}
	};
	const openMoment = (moment: Moment | undefined, nextView: GameView) => {
		if (!selectedGame) return;
		setHovered(null);
		navigate(links.gameTarget(selectedGame, nextView, moment), {
			replace: true,
			preventScrollReset: true,
			state: { ...links.state, mobileSchedule: false },
		});
	};
	const setSelection = (index: number | null, nextView: GameView) => {
		const selected = index ?? momentIndex(plays, null, nextView);
		const event = selected === null ? undefined : plays[selected];
		if (event && expandedPeriods[event.period] === false)
			setExpandedPeriods((prev) => ({ ...prev, [event.period]: true }));
		openMoment(event?.eventId, nextView);
	};
	// Changing the view isn't choosing another play.
	const setView = (nextView: GameView) => {
		if (missing && route.eventId !== null) openMoment(route.eventId, nextView);
		else setSelection(clickedIndex, nextView);
	};

	const setClickedIndex = (index: number | null) => {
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
		if ((clickedIndex !== null || missing) && view !== "replay")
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
		data.calendar.setCursor(null);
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
				to={{ ...location, search: links.search }}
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
		);
		if (
			target.pathname !== location.pathname ||
			target.search !== location.search
		)
			redirect = <Navigate to={target} state={links.state} replace />;
	} else if (links.search !== location.search) {
		redirect = (
			<Navigate
				to={{ ...location, search: links.search }}
				state={location.state}
				replace
			/>
		);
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
		const index = moment ? clickedIndex : null;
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
	const exception =
		selectedGame && !hasPlays && scheduleException(selectedGame);
	const compactTimeline = view === "timeline" && hasPlays;
	const upcoming = selectedGame && isPregame(selectedGame) && !hasPlays;
	const unverified =
		gameDetail &&
		((gameDetail.pregame && !gameDetail.pregame.prediction_source) ||
			plays.some(
				({ prediction }) => prediction && !prediction.prediction_source,
			));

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
			<span className="truncate">{selectedGame.venue}</span>
		</div>
	);
	// The slate can still poll alongside an upcoming or completed game.
	// Keep that game's own successful check with its manual refresh.
	const pollingCheck = canPoll && (scheduleOnly || !selectedGame || isGameLive);
	const checked =
		lastUpdated > 0 && !isGameLoading
			? checkedTime(lastUpdated, pollingCheck)
			: null;
	const lastCheck = checked && (
		<span className="text-xs text-muted-foreground tabular-nums">
			Last checked{" "}
			<time dateTime={checked.iso} title={checked.full}>
				<span aria-hidden="true" className="whitespace-nowrap">
					{checked.short}
				</span>
				<span className="sr-only">{checked.full}</span>
			</time>
		</span>
	);
	const updates = canPoll && (
		<div className="@container flex min-w-0 flex-1 items-center gap-2 text-xs text-muted-foreground">
			{pollingCheck
				? lastCheck
				: offline
					? "Offline"
					: isPolling
						? "Auto updates on"
						: "Updates paused"}
			<Button
				size="sm"
				variant="muted"
				ref={pollingRef}
				className="ml-auto min-h-11 w-20 @min-[21rem]:w-36"
				onClick={() => {
					if (!isPolling && !offline) refresh();
					setIsPolling(!isPolling);
				}}
			>
				{isPolling ? "Pause" : "Resume"}
				<span className="sr-only @min-[21rem]:not-sr-only"> updates</span>
			</Button>
		</div>
	);
	const refreshDisabled = isRefreshing || offline;
	const refreshAction = (!errorMsg || checked) &&
		!isGameLoading &&
		(selectedGame ||
			(showSchedule && !waitingForLink && !isScheduleLoading)) && (
			<div className="ml-auto flex items-center gap-1 sm:gap-2">
				{!pollingCheck && lastCheck}
				<Button
					ref={refreshRef}
					className="min-h-11 min-w-11 aria-disabled:opacity-50"
					size="sm"
					variant="muted"
					onClick={refreshDisabled ? undefined : refresh}
					aria-disabled={refreshDisabled}
					aria-label="Refresh"
					title="Refresh"
				>
					<RefreshCw
						className={isRefreshing ? "motion-safe:animate-spin" : ""}
					/>
					<span className="hidden sm:inline">Refresh</span>
				</Button>
			</div>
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
			<header
				className={cn(
					"-mt-6 mb-1 flex flex-wrap items-center justify-between gap-1 sm:mt-0 sm:mb-4 @[50rem]/dashboard:gap-x-6",
					split ? "min-h-13" : "min-h-11",
				)}
			>
				<h1 className="font-serif text-3xl italic tracking-tight sm:text-4xl">
					Live NHL
				</h1>
				{!scheduleOnly && !exception && !upcoming && (
					<fieldset
						ref={views}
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
								onClick={() => setView(option)}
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
				{split && (
					// Keep the view switcher fixed as polling starts and stops.
					<div className="w-66 @[50rem]/dashboard:w-84">{updates}</div>
				)}
				{!showSchedule && (
					<Button
						asChild
						variant="ghost"
						className="h-11 w-38 justify-start px-2"
					>
						<Link {...openSchedule} ref={gamesRef}>
							<span className="flex items-center gap-1 text-primary">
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
							</span>
						</Link>
					</Button>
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
								className="min-h-11"
								variant="link"
								onClick={() => handleDateChange(selectedDate)}
							>
								Today’s games
							</Button>
						)}
						{!offline && (
							<Button
								size="sm"
								className="min-h-11"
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
							scheduleRef={scheduleRef}
							onSelectDate={handleDateChange}
							onReturn={showInSchedule}
							onOpen={(game) => {
								data.calendar.setCursor(null);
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
							<div className="mt-1 flex flex-wrap items-center gap-x-1">
								{!split && updates}
								{refreshAction}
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

						{exception && selectedGame && (
							<Card size="sm">
								<CardHeader>
									{caption}
									<h2 className="text-xl">
										{selectedGame.away.name} at {selectedGame.home.name}
									</h2>
									<p role="status" className="text-sm text-muted-foreground">
										{exception}
									</p>
								</CardHeader>
							</Card>
						)}
						{gameDetail &&
							selectedGame &&
							!exception &&
							upcoming &&
							gameDate && (
								<Pregame
									key={selectedGame.game_id}
									game={selectedGame}
									day={gameDate}
									detail={gameDetail}
									odds={gameOdds}
									forecasts={forecasts}
								/>
							)}
						{missing && selectedGame && !exception && !upcoming && (
							<MissingPlay
								checking={checkedRequest !== request}
								stale={errorMsg !== null}
								isGameLive={isGameLive}
								plays={plays}
								onSelectPlay={setClickedIndex}
								onTimeline={() => setSelection(null, "timeline")}
								returnFocus={views}
								fallbackFocus={refreshRef}
							/>
						)}
						{gameDetail && selectedGame && !exception && !upcoming && (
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
								{view === "replay" &&
									hasPlays &&
									(missing || clickedIndex !== null) && (
										<Replay
											key={`replay-${selectedGame.game_id}`}
											game={selectedGame}
											plays={plays}
											index={clickedIndex}
											activeIndex={activeIndex}
											onSelectPlay={setClickedIndex}
										/>
									)}
								{view === "shots" && hasPlays && (
									<ShotMap
										game={selectedGame}
										trajectory={plays}
										activeIndex={clickedIndex}
										previewIndex={hoveredIndex}
										onSelectPlay={setClickedIndex}
									/>
								)}
								<WinProbabilityChart
									view={view}
									gameDetail={gameDetail}
									selectedGame={selectedGame}
									activeIndex={activeIndex}
									key={selectedGame.game_id}
									clickedIndex={clickedIndex}
									isGameLive={isGameLive}
									onHoverPlay={setHoveredIndex}
									onSelectPlay={setClickedIndex}
								/>
								{hasPlays && !isPregame(selectedGame) && (
									<div
										ref={ice}
										style={{
											height:
												hoveredIndex !== null ? hovered?.iceHeight : undefined,
										}}
										className={
											hoveredIndex !== null && hovered?.iceHeight
												? "overflow-clip"
												: undefined
										}
									>
										<OnTheIce
											key={`ice-${selectedGame.game_id}`}
											game={selectedGame}
											detail={gameDetail}
											activeIndex={activeIndex}
											previewing={hoveredIndex !== null}
											isPolling={isPolling}
											offline={offline}
										/>
									</div>
								)}
								{unverified && (
									<p className="border-t py-3 text-xs leading-relaxed text-muted-foreground">
										{isGameLive
											? "Some predictions have an unverified source."
											: "Some predictions have an unverified source and may have been reconstructed after the game."}
									</p>
								)}
							</Card>
						)}

						<div className="relative flex flex-wrap items-center gap-x-1 gap-y-2 py-2">
							{gameDetail && selectedGame && !exception && (
								<>
									<Button
										size="sm"
										className="min-h-11 max-sm:has-[>svg]:px-1.5"
										variant="muted"
										onClick={() => shareGame(false)}
									>
										<Share2 />
										Share
									</Button>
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
											<Button
												size="sm"
												className="min-h-11"
												variant="link"
												onClick={() => setClickedIndex(null)}
											>
												{isGameLive ? "Return to live" : "Clear selection"}
											</Button>
										</>
									)}
									<span
										role="status"
										className="pointer-events-none absolute bottom-full left-0 z-10 max-w-full translate-y-1 rounded-md bg-foreground px-3 py-0.5 text-xs text-background empty:sr-only"
									>
										{shareFeedback}
									</span>
								</>
							)}
							{selectedGame && refreshAction}
						</div>
						{!split && updates}
						{gameDetail && selectedGame && !exception && !upcoming && (
							<>
								<ArchivedForecasts
									key={selectedGame.game_id}
									game={selectedGame}
									forecasts={forecasts}
								/>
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
											model={comparisonModel(gameDetail, gameOdds)}
											odds={gameOdds}
										/>
									</details>
								)}
								{hasPlays && (
									<div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-5 @[44rem]/detail:gap-8">
										<PlayFeed
											replay={view === "replay"}
											trajectory={plays}
											key={selectedGame.game_id}
											selectedGame={selectedGame}
											activeIndex={activeIndex}
											clickedIndex={clickedIndex}
											expandedPeriods={expandedPeriods}
											onTogglePeriod={togglePeriod}
											onExpandAll={() => setExpandedPeriods({})}
											onCollapseAll={collapseAllPeriods}
											onHoverPlay={(index) => setHoveredIndex(index, true)}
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
