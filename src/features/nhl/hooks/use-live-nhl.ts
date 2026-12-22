import type { SupabaseClient } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	useEffect,
	useEffectEvent,
	useState,
	useSyncExternalStore,
} from "react";
import {
	type LinkedGame,
	loadGame,
	loadNearbyDates,
	loadSlate,
	sameGap,
} from "@/features/nhl/api/games";
import { useCalendar } from "@/features/nhl/hooks/use-calendar";
import type { Game } from "@/features/nhl/types";
import { scheduleStatus } from "@/features/nhl/utils/calendar";
import {
	LIVE_INTERVAL,
	PREGAME_INTERVAL,
	pollInterval,
} from "@/features/nhl/utils/dates";
import {
	isLiveStatus,
	nhlDate,
	nhlDayBounds,
} from "@/features/nhl/utils/links";
import { isListed } from "@/features/nhl/utils/matchup";
import { isPregame } from "@/features/nhl/utils/plays";
import { getSupabase } from "@/lib/supabase";

function subscribeNetwork(listener: () => void) {
	window.addEventListener("online", listener);
	window.addEventListener("offline", listener);
	return () => {
		window.removeEventListener("online", listener);
		window.removeEventListener("offline", listener);
	};
}

interface UseLiveNhlOptions {
	scheduleDate: string | undefined;
	linked: boolean;
	selectedGameId: number | null;
	isPolling: boolean;
	split: boolean;
	mobileSchedule: boolean;
}

export function useLiveNhl({
	scheduleDate,
	linked,
	selectedGameId,
	isPolling,
	split,
	mobileSchedule,
}: UseLiveNhlOptions) {
	const supabase = getSupabase();
	const offline = useSyncExternalStore(
		subscribeNetwork,
		() => !navigator.onLine,
	);
	const enabled = supabase !== null && !offline;
	const [today, setToday] = useState(() => nhlDate());
	const automatic = isPolling && !offline;
	// A phone schedule only needs summaries, even when it was opened from
	// a game. Keep the cached detail available for the return link.
	const watch = split || !mobileSchedule;
	const client = useQueryClient();
	const gameQuery = useQuery<LinkedGame | null>({
		queryKey: ["nhl", "game", selectedGameId],
		queryFn: ({ signal, queryKey }) => {
			const state = client.getQueryState<LinkedGame | null>(queryKey);
			return loadGame(
				supabase as SupabaseClient,
				selectedGameId as number,
				signal,
				state?.status === "success" ? state.data : undefined,
			);
		},
		enabled: enabled && watch && selectedGameId !== null,
		retry: false,
		staleTime: ({ state }) =>
			!isPolling
				? Infinity
				: state.data && isLiveStatus(state.data.game.status)
					? LIVE_INTERVAL
					: PREGAME_INTERVAL,
		gcTime: 10 * 60_000,
		refetchInterval: ({ state }) =>
			automatic && watch && state.data ? pollInterval(state.data.game) : false,
		refetchOnWindowFocus: automatic && watch,
	});

	// An explicit browse date takes precedence over the game day. A fresh
	// permalink waits for its own date before offering any schedule.
	const gameDate = gameQuery.data?.date;
	const notFound =
		(linked && selectedGameId === null) || gameQuery.data === null;
	const waitingForLink = linked && !gameDate && !scheduleDate && !notFound;
	const selectedDate = scheduleDate ?? gameDate ?? today;
	const showSchedule = split || mobileSchedule || notFound;
	const needSlate = showSchedule && !waitingForLink;

	// The selected game's own query supplies its score. Only poll the remaining
	// games when the reader can see them, and never fetch their play-by-play.
	function slateInterval(games: Game[] = []) {
		if (!needSlate) return false;
		let delay = Infinity;
		for (const game of games) {
			if (watch && gameQuery.data && game.game_id === selectedGameId) continue;
			const interval = pollInterval(game);
			if (interval) delay = Math.min(delay, interval);
		}
		return Number.isFinite(delay) ? delay : false;
	}

	const slateQuery = useQuery({
		queryKey: ["nhl", "slate", selectedDate],
		queryFn: ({ signal }) =>
			loadSlate(supabase as SupabaseClient, selectedDate, signal),
		enabled: enabled && needSlate,
		retry: false,
		staleTime: ({ state }) =>
			!isPolling
				? Infinity
				: state.data?.some((game) => isLiveStatus(game.status))
					? LIVE_INTERVAL
					: PREGAME_INTERVAL,
		refetchInterval: ({ state }) => automatic && slateInterval(state.data),
		refetchOnWindowFocus: automatic && needSlate,
	});
	const selectedGame = gameQuery.data?.game;
	// A detail refresh can disclose a cancellation or move before the
	// independently cached slate is refreshed.
	const slate = needSlate
		? slateQuery.data?.filter(
				(game) =>
					!watch ||
					game.game_id !== selectedGame?.game_id ||
					(isListed(selectedGame) && gameDate === selectedDate),
			)
		: undefined;
	const games = (slate ?? []).map((game) =>
		watch && game.game_id === selectedGame?.game_id ? selectedGame : game,
	);
	const calendar = useCalendar(
		supabase,
		selectedDate,
		enabled && needSlate,
		isPolling,
	);
	const coverage = calendar.coverage(selectedDate);
	const status = scheduleStatus(
		slate?.length,
		coverage.row,
		slateQuery.isLoading || coverage.loading,
		offline || slateQuery.isError || coverage.failed,
	);
	// Nearby dates come from the games table even when the importer
	// cannot certify the day as empty (for example between seasons).
	const showNearby = slateQuery.isSuccess && slate?.length === 0;
	// Seed another empty day inside a known gap without extending its lifetime.
	const gap = showNearby
		? client
				.getQueryCache()
				.findAll({ queryKey: ["nhl", "dates"] })
				.filter(
					({ queryKey, state }) =>
						typeof queryKey[2] === "string" &&
						Array.isArray(state.data) &&
						sameGap(state.data, queryKey[2], selectedDate),
				)
				.sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)[0]?.state
		: undefined;
	const datesQuery = useQuery({
		queryKey: ["nhl", "dates", showNearby ? selectedDate : null],
		initialData: gap?.data as string[] | undefined,
		initialDataUpdatedAt: gap?.dataUpdatedAt,
		queryFn: ({ signal }) =>
			loadNearbyDates(supabase as SupabaseClient, selectedDate, signal),
		enabled: enabled && showNearby,
		retry: false,
		staleTime: isPolling ? 5 * 60_000 : Infinity,
		refetchOnWindowFocus: automatic,
	});

	// Pin the initial choice in this history entry. Later slate reorderings,
	// polling and date changes must never retarget the detail query.
	const firstId =
		split && !linked && selectedGameId === null && !slateQuery.isFetching
			? slate?.find((game) => Number.isSafeInteger(game.game_id))?.game_id
			: undefined;
	// One wake at Eastern midnight starts game-day polling without any
	// overnight requests. Visibility changes catch suspended timers.
	const checkDay = useEffectEvent(() => {
		const next = nhlDate();
		if (!automatic || next === today) return;
		setToday(next);
		if (watch && selectedGame && isPregame(selectedGame) && gameDate === next)
			gameQuery.refetch({ cancelRefetch: false });
		if (needSlate && selectedDate === next) {
			slateQuery.refetch({ cancelRefetch: false });
			calendar.refresh();
		}
	});
	useEffect(() => {
		if (!automatic) return;
		const midnight = Date.parse(nhlDayBounds(today).end) + 1;
		const timer = window.setTimeout(checkDay, midnight - Date.now());
		document.addEventListener("visibilitychange", checkDay);
		return () => {
			window.clearTimeout(timer);
			document.removeEventListener("visibilitychange", checkDay);
		};
	}, [today, automatic]);
	const canPoll = Boolean(
		(watch && selectedGame && pollInterval(selectedGame)) ||
			slateInterval(slate),
	);
	const isRefreshing =
		gameQuery.isFetching ||
		(needSlate && (slateQuery.isFetching || calendar.refreshing)) ||
		(showNearby && datesQuery.isFetching);

	const errorMsg = offline
		? "You’re offline."
		: watch && gameQuery.isError
			? "Couldn’t update this game."
			: null;

	function refresh() {
		if (needSlate) {
			slateQuery.refetch();
			calendar.refresh();
		}
		if (watch && selectedGameId !== null) gameQuery.refetch();
		if (showNearby) datesQuery.refetch();
	}

	return {
		firstId,
		gameDate,
		gameSettled: !offline && !gameQuery.isError && !gameQuery.isFetching,
		notFound,
		waitingForLink,
		selectedDate,
		calendar,
		status,
		nearbyError: datesQuery.isError,
		availableDates: datesQuery.data ?? [],
		showNearby,
		slateError: slateQuery.isError,
		showSchedule,
		games,
		selectedGameId,
		gameDetail: gameQuery.data?.detail,
		gameOdds: gameQuery.data?.odds ?? null,
		selectedGame,
		// A reloaded phone schedule has no cached detail yet.
		returnGame:
			selectedGame ?? games.find((game) => game.game_id === selectedGameId),
		isGameLive: isLiveStatus(selectedGame?.status ?? ""),
		offline,
		canPoll,
		lastUpdated:
			watch && selectedGame
				? gameQuery.dataUpdatedAt
				: slateQuery.dataUpdatedAt,
		isScheduleLoading: needSlate && slateQuery.isLoading,
		isRefreshing,
		isGameLoading: firstId !== undefined || gameQuery.isLoading,
		errorMsg,
		refresh,
	};
}
