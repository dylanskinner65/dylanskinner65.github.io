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
import { DateStrip } from "@/features/nhl/components/date-strip";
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
	const [isPolling, setIsPolling] = useState(false);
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
		selectedDate,
		availableDates,
		games,
		selectedGameId,
		gameDetail,
		gameOdds,
		selectedGame,
		isGameLive,
		isOnline,
		isScheduleLoading,
		isRefreshing,
		isGameLoading,
		errorMsg,
		refresh,
	} = useLiveNhl({ date, routeGameId, isPolling });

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
			{ replace: true, preventScrollReset: true },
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

	const handleDateTabChange = (dateStr: string) => {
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
			setShowGames(null);
			navigate(gamePath(gameId, game.away.abbrev, game.home.abbrev));
		}
	};

	// Where the address bar should point: a fixed-up slug, no unknown moment, no bad date.
	const currentUrl = location.pathname + location.search;
	let canonicalUrl: string | null = null;
	if (date && !isNhlDate(date)) {
		canonicalUrl = "/live-nhl";
	} else if (routeGameId && linked && gameDetail) {
		const params = new URLSearchParams(searchParams);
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
	const showSchedule =
		showGames ??
		(notFound ||
			(!isScheduleLoading && !games.length && !selectedGame && isOnline));
	const hasPlays = Boolean(gameDetail?.trajectory.length);
	const upcoming = selectedGame && isPregame(selectedGame) && !hasPlays;
	const unverified =
		gameDetail &&
		((gameDetail.pregame && !gameDetail.pregame.prediction_source) ||
			gameDetail.trajectory.some(
				({ prediction }) => prediction && !prediction.prediction_source,
			));
	const dateLabel = new Date(`${selectedDate}T12:00:00Z`).toLocaleDateString(
		"en-US",
		{ timeZone: "UTC", month: "short", day: "numeric", year: "numeric" },
	);
	return (
		<div
			style={
				{ "--away": colors?.away, "--home": colors?.home } as CSSProperties
			}
		>
			{redirect && <Navigate to={redirect + location.hash} replace />}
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
				<div className="text-right">
					<button
						type="button"
						aria-expanded={showSchedule}
						aria-controls="nhl-schedule"
						onClick={() => setShowGames(!showSchedule)}
						className="ml-auto flex min-h-10 items-center justify-end gap-1.5 rounded-md text-xs text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
					>
						<CalendarDays className="size-4" aria-hidden="true" />
						<span className="sr-only sm:not-sr-only">Games</span>
						{routeGameId && !linked && isGameLoading ? (
							"Loading…"
						) : (
							<time className="font-mono" dateTime={selectedDate}>
								{dateLabel}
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

			{errorMsg && !isOnline && (
				<Alert variant="destructive" className="mb-4">
					<AlertTriangle />
					<AlertDescription>
						Couldn’t update NHL data. Try refreshing.
					</AlertDescription>
				</Alert>
			)}
			{notFound && (
				<Alert className="mb-4">
					<AlertTriangle />
					<AlertDescription>
						Game not found. Choose another game below.
					</AlertDescription>
				</Alert>
			)}

			<nav id="nhl-schedule" aria-label="NHL schedule" hidden={!showSchedule}>
				{showSchedule && (
					<>
						<DateStrip
							availableDates={availableDates}
							selectedDate={selectedDate}
							onSelectDate={handleDateTabChange}
						/>
						<GameCarousel
							games={games}
							selectedDate={selectedDate}
							selectedGameId={selectedGameId}
							isScheduleLoading={isScheduleLoading}
							onSelectGame={handleSelectGame}
						/>
					</>
				)}
			</nav>

			{(isGameLoading || (isOnline && isScheduleLoading && !selectedGame)) && (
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
						{isGameLive && (
							<Button
								size="sm"
								variant={isPolling ? "secondary" : "muted"}
								aria-pressed={isPolling}
								onClick={() => setIsPolling(!isPolling)}
							>
								Auto-refresh {isPolling ? "on" : "off"}
							</Button>
						)}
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
				<Button
					className="ml-auto"
					size="sm"
					variant="muted"
					onClick={refresh}
					disabled={isRefreshing && isOnline}
					aria-label="Refresh"
					title="Refresh"
				>
					<RefreshCw
						className={
							isRefreshing && isOnline ? "motion-safe:animate-spin" : ""
						}
					/>
					<span className="hidden sm:inline">Refresh</span>
				</Button>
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
								trajectory={
									hideFuture ? plays.slice(0, clickedIndex + 1) : plays
								}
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
