import {
	AlertTriangle,
	CalendarDays,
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
import { DateStrip, EmptyDay } from "@/features/nhl/components/date-strip";
import { GameCarousel } from "@/features/nhl/components/game-carousel";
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
import type { Game } from "@/features/nhl/types";
import { dateLabel } from "@/features/nhl/utils/dates";
import {
	type GameView,
	gamePath,
	isNhlDate,
	NHL_SITE_URL,
	nhlDate,
} from "@/features/nhl/utils/links";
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
import { matchupColors } from "@/features/nhl/utils/teams";
import { eventIndex } from "@/features/nhl/utils/timeline";
import { useDocumentMeta } from "@/hooks/use-document-meta";

export function LiveNhlDashboard() {
	const location = useLocation();
	const navigate = useNavigate();
	const [openedOn] = useState(() => nhlDate());
	const route = nhlRoute(useParams(), location, openedOn);
	const { view, hideFuture } = route;

	const { resolvedTheme } = useTheme();
	const calendar = useRef<HTMLInputElement>(null);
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
	const data = useLiveNhl({ ...route, isPolling });
	const links = nhlLinks(location, route, data);
	const {
		gameDate,
		gameSettled,
		firstId,
		notFound,
		waitingForLink,
		selectedDate,
		availableDates,
		games,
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

	// Chart and play-log selection. The clicked play lives in the URL (?t=e<eventId>).
	const plays = gameDetail?.trajectory ?? [];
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
			state: links.state,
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
		if (clickedIndex !== null && view !== "replay") setClickedIndex(null);
		else setHovered(null);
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
	const handleSelectGame = (game: Game) => {
		setHovered(null);
		const { to, ...options } = links.gameLink(game);
		navigate(to, options);
	};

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
	} else if (selectedGame && (route.linked || clickedIndex !== null)) {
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
	const gameTitle = selectedGame
		? `${selectedGame.away.abbrev} at ${selectedGame.home.abbrev}, ${new Date(`${gameDate}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" })} | Live NHL Predictions`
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
	const hasPlays = Boolean(gameDetail?.trajectory.length);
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
	return (
		<div
			style={
				{ "--away": colors?.away, "--home": colors?.home } as CSSProperties
			}
		>
			{redirect}
			<header className="-mt-6 mb-1 flex flex-wrap items-center justify-between gap-1 sm:mt-0 sm:mb-4">
				<h1 className="font-serif text-3xl italic tracking-tight sm:text-4xl">
					Live NHL
				</h1>
				{hasPlays && (
					<fieldset className="order-last flex w-full rounded-lg bg-muted p-1 sm:mt-2 md:order-none md:mt-0 md:w-auto lg:ml-4">
						<legend className="sr-only">Game view</legend>
						{(["timeline", "replay", "shots"] as const).map((option) => (
							<button
								key={option}
								type="button"
								aria-pressed={view === option}
								onClick={() => setSelection(clickedIndex, option)}
								className="min-h-11 flex-1 rounded-md px-2 sm:px-3 text-sm font-medium whitespace-nowrap text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:text-foreground"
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
				{(selectedGame || canPoll) && (
					<div className="order-last flex w-full flex-wrap items-center justify-between gap-x-2 lg:order-none lg:w-auto lg:mr-auto lg:ml-4 lg:flex-row">
						{selectedGame && (
							<span className="text-xs text-muted-foreground">
								Updated{" "}
								<time
									className="font-mono"
									dateTime={refreshedAt.toISOString()}
								>
									{refreshedAt.toLocaleTimeString("en-US", {
										timeZone: "America/New_York",
										timeZoneName: "short",
										hour: "numeric",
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
								onClick={() => {
									if (!isPolling && !offline) refresh();
									setIsPolling(!isPolling);
								}}
							>
								{isPolling ? "Pause" : "Resume"}
								<span className="sr-only min-[376px]:not-sr-only">
									{" "}
									updates
								</span>
							</Button>
						)}
					</div>
				)}
				<div className="text-right">
					<button
						type="button"
						aria-expanded={showSchedule && !waitingForLink}
						disabled={waitingForLink}
						aria-controls="nhl-schedule"
						onClick={() =>
							navigate(location, {
								state: { ...location.state, showGames: !showSchedule },
								replace: true,
								preventScrollReset: true,
							})
						}
						className="ml-auto flex min-h-11 sm:min-h-10 items-center justify-end gap-1.5 rounded-md text-xs text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
					>
						<CalendarDays className="size-4" aria-hidden="true" />
						<span className="sr-only md:not-sr-only">Games</span>
						{waitingForLink ? (
							isGameLoading ? (
								"Loading…"
							) : (
								"Date unavailable"
							)
						) : (
							<time className="font-mono" dateTime={selectedDate}>
								{dateLabel(selectedDate)}
							</time>
						)}
						<ChevronDown
							className={showSchedule ? "size-4 rotate-180" : "size-4"}
							aria-hidden="true"
						/>
					</button>
					{selectedGame?.venue && (
						<p className="hidden text-xs text-muted-foreground md:block">
							{selectedGame.venue}
						</p>
					)}
				</div>
			</header>

			{errorMsg && (
				<Alert className="mb-4">
					<AlertTriangle />
					<AlertDescription>
						<p>
							{errorMsg} {selectedGame && "Showing the last available score."}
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

			<nav
				id="nhl-schedule"
				aria-label="NHL schedule"
				hidden={!showSchedule || waitingForLink}
			>
				<div className="mb-4 grid grid-cols-1 items-center gap-2 border-y py-2 lg:flex lg:justify-between">
					<DateStrip
						calendar={calendar}
						selectedDate={selectedDate}
						onSelectDate={handleDateChange}
					/>
					{isScheduleLoading && selectedGame && (
						<span role="status" className="text-sm text-muted-foreground">
							Loading schedule…
						</span>
					)}
					<GameCarousel
						games={games}
						hideFuture={hideFuture}
						selectedGameId={selectedGameId}
						onSelectGame={handleSelectGame}
					/>
				</div>
			</nav>
			{empty && showSchedule && (
				<EmptyDay
					search={links.daySearch}
					onNavigate={(day) => {
						calendar.current?.focus({ preventScroll: true });
						handleDateChange(day);
					}}
					selectedDate={selectedDate}
					availableDates={availableDates}
				/>
			)}

			{gameDate && selectedGame && gameDate !== selectedDate && (
				<div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 text-sm">
					<span>
						Viewing {selectedGame.away.abbrev} at {selectedGame.home.abbrev} ·{" "}
						<time dateTime={gameDate}>{dateLabel(gameDate)}</time>
					</span>
					<Button
						variant="link"
						size="sm"
						onClick={() => handleDateChange(gameDate)}
					>
						Show this game’s day
					</Button>
				</div>
			)}

			{(isGameLoading || (isScheduleLoading && !selectedGame)) && (
				<div role="status">
					<span className="sr-only">Loading game…</span>
					<Skeleton className="h-36 w-full" />
				</div>
			)}

			{gameDetail && selectedGame && unavailable && (
				<div className="flex flex-wrap items-center gap-2 border-y py-4 text-sm">
					Play-by-play unavailable. The score is hidden.
					<Button
						variant="link"
						onClick={() => setSelection(null, view, false)}
					>
						Show game
					</Button>
				</div>
			)}
			{gameDetail && selectedGame && !unavailable && (
				<Card
					size="flush"
					className={
						hasPlays
							? "@container -mx-2 px-2 sm:mx-0 sm:px-4 lg:px-6 xl:px-8"
							: "@container px-2 min-[376px]:px-3 sm:px-4 lg:px-6 xl:px-8"
					}
				>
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
				{!errorMsg && !isGameLoading && (selectedGame || empty) && (
					<Button
						className="ml-auto"
						size="sm"
						variant="muted"
						onClick={refresh}
						disabled={isRefreshing}
						aria-label="Refresh"
						title="Refresh"
					>
						<RefreshCw
							className={isRefreshing ? "motion-safe:animate-spin" : ""}
						/>
						<span className="hidden sm:inline">Refresh</span>
					</Button>
				)}
			</div>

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
						<div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] xl:gap-14">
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
	);
}
