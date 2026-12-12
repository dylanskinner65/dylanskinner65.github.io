import type { SupabaseClient } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import {
	type LinkedGame,
	loadGame,
	loadNearbyDates,
	loadSlate,
	sameGap,
} from "@/features/nhl/api/games";
import type { Game } from "@/features/nhl/types";
import { LIVE_INTERVAL, pollInterval } from "@/features/nhl/utils/dates";
import { isLiveStatus, nhlDate } from "@/features/nhl/utils/links";
import { isFinal } from "@/features/nhl/utils/plays";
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
	const today = nhlDate();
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
				: state.data && isFinal(state.data.game)
					? 5 * 60_000
					: LIVE_INTERVAL,
		gcTime: 10 * 60_000,
		refetchInterval: ({ state }) =>
			automatic && watch && state.data ? pollInterval(state.data.game) : false,
		refetchOnWindowFocus: ({ state }) =>
			Boolean(
				automatic && watch && state.data && pollInterval(state.data.game),
			),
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
		staleTime: isPolling ? LIVE_INTERVAL : Infinity,
		refetchInterval: ({ state }) => automatic && slateInterval(state.data),
		refetchOnWindowFocus: ({ state }) =>
			Boolean(automatic && slateInterval(state.data)),
	});
	const slate = needSlate ? slateQuery.data : undefined;
	const empty = slate?.length === 0;
	// Seed another empty day inside a known gap without extending its lifetime.
	const gap = empty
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
		queryKey: ["nhl", "dates", empty ? selectedDate : null],
		initialData: gap?.data as string[] | undefined,
		initialDataUpdatedAt: gap?.dataUpdatedAt,
		queryFn: ({ signal }) =>
			loadNearbyDates(supabase as SupabaseClient, selectedDate, signal),
		enabled: enabled && empty,
		retry: false,
		staleTime: 5 * 60_000,
	});

	// Pin the initial choice in this history entry. Later slate reorderings,
	// polling and date changes must never retarget the detail query.
	const firstId =
		split && !linked && selectedGameId === null && !slateQuery.isFetching
			? slate?.find((game) => Number.isSafeInteger(game.game_id))?.game_id
			: undefined;
	const selectedGame = gameQuery.data?.game;
	const games = (slate ?? []).map((game) =>
		watch && game.game_id === selectedGame?.game_id ? selectedGame : game,
	);
	const canPoll = Boolean(
		(watch && selectedGame && pollInterval(selectedGame)) ||
			slateInterval(slate),
	);
	const isRefreshing =
		gameQuery.isFetching ||
		(needSlate && slateQuery.isFetching) ||
		(empty && datesQuery.isFetching);
	const scheduleError = needSlate && slateQuery.isError;
	const errorMsg = offline
		? "You’re offline."
		: watch && gameQuery.isError
			? "Couldn’t update this game."
			: scheduleError
				? "Couldn’t update the schedule."
				: empty && datesQuery.isError
					? "Couldn’t find nearby game days."
					: null;

	function refresh() {
		if (needSlate) slateQuery.refetch();
		if (watch && selectedGameId !== null) gameQuery.refetch();
		if (empty) datesQuery.refetch();
	}

	return {
		firstId,
		gameDate,
		gameSettled: !offline && !gameQuery.isError && !gameQuery.isFetching,
		notFound,
		waitingForLink,
		selectedDate,
		availableDates: datesQuery.data ?? [],
		empty,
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
