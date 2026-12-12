import { AlertTriangle, RefreshCw } from "lucide-react";
import { useRef, useState } from "react";
import {
	Navigate,
	useLocation,
	useNavigate,
	useParams,
	useSearchParams,
} from "react-router-dom";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { DateStrip } from "@/features/nhl/components/date-strip";
import { GameCarousel } from "@/features/nhl/components/game-carousel";
import { PlayFeed } from "@/features/nhl/components/play-feed";
import { Scoreboard } from "@/features/nhl/components/scoreboard";
import { TeamStats } from "@/features/nhl/components/team-stats";
import { WinProbabilityChart } from "@/features/nhl/components/win-probability-chart";
import { useLiveNhl } from "@/features/nhl/hooks/use-live-nhl";
import {
	gamePath,
	isNhlDate,
	NHL_SITE_URL,
	parseMoment,
} from "@/features/nhl/utils/links";
import { playClock } from "@/features/nhl/utils/plays";
import { useDocumentMeta } from "@/hooks/use-document-meta";

export function LiveNhlDashboard() {
	const { date, gameId: routeGameId } = useParams();
	const location = useLocation();
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();

	const [isPolling, setIsPolling] = useState(false);
	// Periods are open unless the reader collapsed them.
	const [expandedPeriods, setExpandedPeriods] = useState<
		Record<number, boolean>
	>({});
	const [hovered, setHovered] = useState<{
		gameId: number;
		index: number;
	} | null>(null);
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
	const momentId = parseMoment(searchParams.get("t"));
	const momentIndex =
		gameDetail && momentId !== null
			? gameDetail.trajectory.findIndex((play) => play.eventId === momentId)
			: -1;
	const clickedIndex = momentIndex >= 0 ? momentIndex : null;
	const hoveredIndex =
		hovered && hovered.gameId === selectedGameId ? hovered.index : null;
	const activeIndex = hoveredIndex !== null ? hoveredIndex : clickedIndex;

	// Open the period holding a play the reader points at, if they had collapsed it.
	const revealPlay = (index: number) => {
		const period = gameDetail?.trajectory[index]?.period;
		if (period !== undefined && expandedPeriods[period] === false) {
			setExpandedPeriods((prev) => ({ ...prev, [period]: true }));
		}
	};
	const setHoveredIndex = (index: number | null) => {
		if (index === null || selectedGameId === null) {
			setHovered(null);
			return;
		}
		setHovered({ gameId: selectedGameId, index });
		revealPlay(index);
	};
	const setClickedIndex = (index: number | null) => {
		if (!selectedGame) return;
		const event = index === null ? undefined : gameDetail?.trajectory[index];
		if (index !== null) revealPlay(index);
		navigate(
			gamePath(
				selectedGame.game_id,
				selectedGame.away.abbrev,
				selectedGame.home.abbrev,
				event?.eventId,
			),
			{ replace: true },
		);
	};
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
		navigate(`/live-nhl/${dateStr}`);
	};
	const handleSelectGame = (gameId: number) => {
		const game = games.find((item) => item.game_id === gameId);
		if (game) navigate(gamePath(gameId, game.away.abbrev, game.home.abbrev));
	};

	// Where the address bar should point: a fixed-up slug, no unknown moment, no bad date.
	const currentUrl = location.pathname + location.search;
	let canonicalUrl: string | null = null;
	if (date && !isNhlDate(date)) {
		canonicalUrl = "/live-nhl";
	} else if (routeGameId && linked && gameDetail) {
		const params = new URLSearchParams(searchParams);
		if (params.has("t") && momentIndex < 0) params.delete("t");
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
		if (!selectedGame) return;
		const event =
			moment && clickedIndex !== null
				? gameDetail?.trajectory[clickedIndex]
				: undefined;
		const url =
			NHL_SITE_URL +
			gamePath(
				selectedGame.game_id,
				selectedGame.away.abbrev,
				selectedGame.home.abbrev,
				event?.eventId,
			);
		const text = `${selectedGame.away.abbrev} ${event?.away_score ?? selectedGame.away.score}, ${selectedGame.home.abbrev} ${event?.home_score ?? selectedGame.home.score} (${event ? playClock(event) : selectedGame.status}), live win probability on dylanskinner.dev`;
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

	return (
		<Card className="relative block w-full gap-0 overflow-hidden p-4 md:p-8">
			{redirect && <Navigate to={redirect} replace />}
			{/* Header */}
			<div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-foreground/5 pb-6 mb-8">
				<div>
					<div className="flex items-center gap-3">
						<span
							aria-hidden="true"
							className={`size-2 shrink-0 rounded-full ${isOnline ? "bg-success" : "bg-muted-foreground"}`}
						/>
						<h2 className="font-serif text-2xl italic tracking-tight text-foreground md:text-3xl">
							Live win probability
						</h2>
					</div>
					{!isOnline && (
						<p className="mt-1.5 text-sm text-muted-foreground">
							Prediction server offline
						</p>
					)}
				</div>

				<div className="flex items-center gap-3 w-full md:w-auto">
					<Button
						variant="outline"
						onClick={refresh}
						disabled={isRefreshing}
						title="Refresh Data"
					>
						<RefreshCw className={isRefreshing ? "animate-spin" : ""} />
						Refresh
					</Button>
				</div>
			</div>

			{/* Error Message */}
			{errorMsg && (
				<Alert variant="destructive" className="mb-8">
					<AlertTriangle />
					<AlertDescription>{errorMsg}</AlertDescription>
				</Alert>
			)}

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

			{notFound && (
				<Alert>
					<AlertTriangle />
					<AlertDescription>
						Game not found. Choose a game from today's slate above.
					</AlertDescription>
				</Alert>
			)}

			{/* Main Panel Detail (Scoreboard & Interactive Scrubber Line Chart) */}
			{gameDetail && selectedGame && (
				<div className="space-y-8">
					<Scoreboard
						gameDetail={gameDetail}
						selectedGame={selectedGame}
						gameOdds={gameOdds}
						activeIndex={activeIndex}
						hasMoment={clickedIndex !== null}
						isGameLive={isGameLive}
						isPolling={isPolling}
						shareFeedback={shareFeedback}
						onShare={shareGame}
						onTogglePolling={() => setIsPolling(!isPolling)}
					/>

					<WinProbabilityChart
						gameDetail={gameDetail}
						selectedGame={selectedGame}
						activeIndex={activeIndex}
						onHoverPlay={setHoveredIndex}
						onSelectPlay={setClickedIndex}
					/>

					{/* Two-column layout for Event Feed and Stats Aggregation */}
					<div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
						<PlayFeed
							trajectory={gameDetail.trajectory}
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
				</div>
			)}

			{/* Loading state spinner */}
			{isGameLoading && (
				<div className="flex flex-col items-center justify-center p-20 gap-3">
					<Spinner className="size-8 text-primary" />
					<span className="text-sm text-muted-foreground font-semibold">
						Processing play-by-play datasets...
					</span>
				</div>
			)}
		</Card>
	);
}
