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
	useSearchParams,
} from "react-router-dom";
import { useTheme } from "@/components/theme-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DateStrip, EmptyDay } from "@/features/nhl/components/date-strip";
import { GameCarousel } from "@/features/nhl/components/game-carousel";
import { PlayFeed } from "@/features/nhl/components/play-feed";
import {
	PregameComparison,
	Scoreboard,
} from "@/features/nhl/components/scoreboard";
import { ShotMap } from "@/features/nhl/components/shot-map";
import { TeamStats } from "@/features/nhl/components/team-stats";
import { WinProbabilityChart } from "@/features/nhl/components/win-probability-chart";
import { useLiveNhl } from "@/features/nhl/hooks/use-live-nhl";
import { dateLabel } from "@/features/nhl/utils/dates";
import {
	type GameView,
	gamePath,
	isNhlDate,
	NHL_SITE_URL,
	parseMoment,
} from "@/features/nhl/utils/links";
import {
	isPregame,
	scoreboardState,
	startTime,
} from "@/features/nhl/utils/plays";
import { matchupColors } from "@/features/nhl/utils/teams";
import { eventIndex } from "@/features/nhl/utils/timeline";
import { useDocumentMeta } from "@/hooks/use-document-meta";

export function LiveNhlDashboard() {
	const { date, gameId: routeGameId } = useParams();
	const location = useLocation();
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();

	const { resolvedTheme } = useTheme();
	const [showGames, setShowGames] = useState<boolean | null>(null);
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
	const [hiddenGame, setHiddenGame] = useState<number | null>(null);
	const [shareFeedback, setShareFeedback] = useState("");
	const shareTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

	// Data. The URL decides what is selected; TanStack Query loads, caches and
	// polls it, and drops responses for selections the reader has moved past.
	const {
		linked,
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
	} = useLiveNhl({
		date: date ?? location.state?.scheduleDate,
		routeGameId,
		isPolling,
		showGames,
	});

	// Chart and play-log selection. The clicked play lives in the URL (?t=e<eventId>).
	const view: GameView =
		searchParams.get("view") === "shots" ? "shots" : "timeline";
	const momentId = parseMoment(searchParams.get("t"));
	const plays = gameDetail?.trajectory ?? [];
	const clickedIndex = eventIndex(plays, momentId);
	const hoveredIndex =
		hovered?.gameId === selectedGameId
			? eventIndex(plays, hovered.eventId)
			: null;
	const activeIndex = hoveredIndex ?? clickedIndex;
	const hideFuture = clickedIndex !== null && hiddenGame === selectedGameId;
	// A feed correction can remove the pinned event during a replay.
	if (
		hiddenGame !== null &&
		gameDetail &&
		momentId !== null &&
		clickedIndex === null
	)
		setHiddenGame(null);

	const setHoveredIndex = (index: number | null) => {
		const play = index === null ? null : plays[index];
		if (!play || selectedGameId === null) {
			setHovered(null);
		} else if (hoveredIndex !== index) {
			setHovered({ gameId: selectedGameId, eventId: play.eventId });
		}
	};
	const setSelection = (index: number | null, nextView: GameView) => {
		if (!selectedGame) return;
		setHovered(null);
		const params = new URLSearchParams(searchParams);
		if (nextView === "timeline") params.delete("view");
		else params.set("view", nextView);
		if (index === null) {
			params.delete("t");
			setHiddenGame(null);
		} else {
			const event = plays[index];
			params.set("t", `e${event.eventId}`);
			if (expandedPeriods[event.period] === false)
				setExpandedPeriods((prev) => ({ ...prev, [event.period]: true }));
		}
		navigate(
			{
				pathname: gamePath(
					selectedGame.game_id,
					selectedGame.away.abbrev,
					selectedGame.home.abbrev,
				),
				search: params.toString(),
				hash: location.hash,
			},
			{
				replace: true,
				preventScrollReset: true,
				state: date ? { scheduleDate: selectedDate } : location.state,
			},
		);
	};

	const setClickedIndex = (index: number | null) => setSelection(index, view);
	const clearMoment = useEffectEvent((event: KeyboardEvent) => {
		if (event.key !== "Escape" || event.defaultPrevented) return;
		if (clickedIndex !== null) setClickedIndex(null);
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

	const handleDateChange = (dateStr: string) => {
		setHovered(null);
		setHiddenGame(null);
		setShowGames(true);
		navigate(`/live-nhl/${dateStr}`);
	};
	const handleSelectGame = (gameId: number) => {
		const game = games.find((item) => item.game_id === gameId);
		if (game) {
			setHovered(null);
			setHiddenGame(null);
			setShowGames(true);
			// Keep the current selector mounted while the next game's details load.
			navigate(gamePath(gameId, game.away.abbrev, game.home.abbrev), {
				state: { scheduleDate: selectedDate },
			});
		}
	};

	// Where the address bar should point: a fixed-up slug, no unknown moment, no bad date.
	const currentUrl = location.pathname + location.search;
	let canonicalUrl: string | null = null;
	if (date && !isNhlDate(date)) {
		canonicalUrl = "/live-nhl";
	} else if (routeGameId && linked && gameDetail) {
		const params = new URLSearchParams(searchParams);
		if (view === "timeline") params.delete("view");
		if (params.has("t") && clickedIndex === null) params.delete("t");
		const query = params.toString();
		canonicalUrl =
			gamePath(routeGameId, linked.game.away.abbrev, linked.game.home.abbrev) +
			(query ? `?${query}` : "");
	}
	const redirect =
		canonicalUrl !== null && canonicalUrl !== currentUrl ? canonicalUrl : null;

	const gameTitle = selectedGame
		? `${selectedGame.away.abbrev} at ${selectedGame.home.abbrev}, ${new Date(`${selectedDate}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" })} | Live NHL Predictions`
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
		const text = state.upcoming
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
	const upcoming = selectedGame && isPregame(selectedGame) && !hasPlays;
	const unverified =
		gameDetail &&
		((gameDetail.pregame && !gameDetail.pregame.prediction_source) ||
			gameDetail.trajectory.some(
				({ prediction }) => prediction && !prediction.prediction_source,
			));

	const refreshedAt = new Date(lastUpdated);
	return (
		<div
			style={
				{ "--away": colors?.away, "--home": colors?.home } as CSSProperties
			}
		>
			{redirect && (
				<Navigate
					to={redirect + location.hash}
					state={location.state}
					replace
				/>
			)}
			<header className="mb-4 flex flex-wrap items-center justify-between gap-1">
				<h1 className="font-serif text-3xl italic tracking-tight sm:text-4xl">
					Live NHL
				</h1>
				{hasPlays && (
					<fieldset className="order-last mt-2 flex w-full rounded-lg bg-muted p-1 sm:order-none sm:mt-0 sm:w-auto">
						<legend className="sr-only">Game view</legend>
						{(["timeline", "shots"] as const).map((option) => (
							<button
								key={option}
								type="button"
								aria-pressed={view === option}
								onClick={() => setSelection(clickedIndex, option)}
								className="min-h-11 flex-1 rounded-md px-4 text-sm font-medium whitespace-nowrap text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:text-foreground"
							>
								{option === "timeline" ? "Timeline" : "Shot map"}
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
						onClick={() => setShowGames(!showSchedule)}
						className="ml-auto flex min-h-10 items-center justify-end gap-1.5 rounded-md text-xs text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
					>
						<CalendarDays className="size-4" aria-hidden="true" />
						<span className="sr-only sm:not-sr-only">Games</span>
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
						<p className="hidden text-xs text-muted-foreground sm:block">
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
						selectedGameId={selectedGameId}
						onSelectGame={handleSelectGame}
					/>
				</div>
			</nav>
			{empty && (
				<EmptyDay
					onNavigate={() => calendar.current?.focus({ preventScroll: true })}
					selectedDate={selectedDate}
					availableDates={availableDates}
				/>
			)}

			{(isGameLoading || (isScheduleLoading && !selectedGame)) && (
				<div role="status">
					<span className="sr-only">Loading game…</span>
					<Skeleton className="h-36 w-full" />
				</div>
			)}

			{gameDetail && selectedGame && (
				<Card
					size="flush"
					className="@container px-2 min-[376px]:px-3 sm:px-4 lg:px-6 xl:px-8"
				>
					<Scoreboard
						gameDetail={gameDetail}
						selectedGame={selectedGame}
						activeIndex={activeIndex}
						isGameLive={isGameLive}
					/>
					{view === "shots" && hasPlays && (
						<ShotMap
							game={selectedGame}
							trajectory={plays}
							activeIndex={clickedIndex}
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
							shotMap={view === "shots"}
							gameDetail={gameDetail}
							selectedGame={selectedGame}
							activeIndex={activeIndex}
							key={selectedGame.game_id}
							clickedIndex={clickedIndex}
							isGameLive={isGameLive}
							hideFuture={hideFuture}
							onToggleFuture={() => {
								if (clickedIndex === null) setClickedIndex(0);
								setHiddenGame(hideFuture ? null : selectedGameId);
							}}
							onHoverPlay={setHoveredIndex}
							onSelectPlay={setClickedIndex}
						/>
					)}
					{unverified && (
						<p className="border-t py-3 text-xs leading-relaxed text-muted-foreground">
							{upcoming
								? "The source of the pregame estimate is unverified."
								: isGameLive
									? "Some predictions have an unverified source."
									: "Some predictions have an unverified source and may have been reconstructed after the game."}
						</p>
					)}
				</Card>
			)}

			<div className="flex flex-wrap items-center gap-x-1 gap-y-2 py-2">
				{gameDetail && selectedGame && (
					<>
						<Button size="sm" variant="muted" onClick={() => shareGame(false)}>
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

			{gameDetail && selectedGame && !upcoming && (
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
								hideFuture={hideFuture}
								trajectory={
									hideFuture ? plays.slice(0, clickedIndex + 1) : plays
								}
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
