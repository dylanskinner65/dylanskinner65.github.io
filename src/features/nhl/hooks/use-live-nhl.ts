import type { SupabaseClient } from "@supabase/supabase-js";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { loadGame, loadGameDates, loadSlate } from "@/features/nhl/api/games";
import type { Game } from "@/features/nhl/types";
import { LIVE_INTERVAL, pollInterval } from "@/features/nhl/utils/dates";
import {
	isLiveStatus,
	isNhlDate,
	nhlDate,
	parseGameId,
} from "@/features/nhl/utils/links";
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
	date: string | undefined;
	routeGameId: string | undefined;
	isPolling: boolean;
	showGames: boolean | null;
}

export function useLiveNhl({
	date,
	routeGameId,
	isPolling,
	showGames,
}: UseLiveNhlOptions) {
	const supabase = getSupabase();
	const offline = useSyncExternalStore(
		subscribeNetwork,
		() => !navigator.onLine,
	);
	const enabled = supabase !== null && !offline;
	const today = nhlDate();
	const automatic = isPolling && !offline;
	const gameOptions = (id: number | null) =>
		queryOptions({
			queryKey: ["nhl", "game", id],
			queryFn: ({ signal }) =>
				loadGame(supabase as SupabaseClient, id as number, signal),
			enabled: enabled && id !== null,
			retry: false,
			staleTime: isPolling ? LIVE_INTERVAL : Infinity,
			refetchInterval: ({ state }) =>
				automatic && state.data ? pollInterval(state.data.game) : false,
			refetchOnWindowFocus: ({ state }) =>
				Boolean(automatic && state.data && pollInterval(state.data.game)),
		});

	// A permalink gets its date from the game. Never show today's schedule while
	// waiting for it. A date route instead gets its first game from the slate.
	const linkedId = parseGameId(routeGameId);
	const linkedQuery = useQuery(gameOptions(linkedId));
	const linked = linkedQuery.data ?? null;
	const notFound =
		Boolean(routeGameId) && (linkedId === null || linkedQuery.data === null);
	const knownDate = linked?.date ?? (date && isNhlDate(date) ? date : null);
	const waitingForLink = Boolean(routeGameId && !knownDate && !notFound);
	const selectedDate = knownDate ?? today;
	const expanded = showGames ?? (notFound || Boolean(date));
	const needSlate = !routeGameId || (expanded && !waitingForLink);

	// The selected game's own query supplies its score. Only poll the remaining
	// games when the reader can see them, and never fetch their play-by-play.
	function slateInterval(games: Game[] = []) {
		if (!expanded) return false;
		const selectedId = routeGameId ? linkedId : games[0]?.game_id;
		let delay = Infinity;
		for (const game of games) {
			if (game.game_id === selectedId) continue;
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
	const empty = !linked && slate?.length === 0;
	const datesQuery = useQuery({
		queryKey: ["nhl", "dates"],
		queryFn: ({ signal }) => loadGameDates(supabase as SupabaseClient, signal),
		enabled: enabled && empty,
		retry: false,
		staleTime: 5 * 60_000,
	});

	const firstId = routeGameId ? null : (slate?.[0]?.game_id ?? null);
	const firstQuery = useQuery(gameOptions(firstId));
	const gameQuery = routeGameId ? linkedQuery : firstQuery;
	const selectedGameId = linkedId ?? firstId;
	const selectedGame = gameQuery.data?.game;
	const games = (slate ?? []).map((game) =>
		game.game_id === selectedGame?.game_id ? selectedGame : game,
	);
	const canPoll = Boolean(
		(selectedGame && pollInterval(selectedGame)) || slateInterval(slate),
	);
	const isRefreshing =
		gameQuery.isFetching ||
		(needSlate && slateQuery.isFetching) ||
		(empty && datesQuery.isFetching);
	const gameError =
		gameQuery.isError || (firstId !== null && firstQuery.data === null);
	const scheduleError = needSlate && slateQuery.isError;
	const errorMsg = offline
		? "You’re offline."
		: gameError
			? "Couldn’t update this game."
			: scheduleError
				? "Couldn’t update the schedule."
				: empty && datesQuery.isError
					? "Couldn’t find nearby game days."
					: null;

	function refresh() {
		if (needSlate) slateQuery.refetch();
		if (selectedGameId !== null) gameQuery.refetch();
		if (empty) datesQuery.refetch();
	}

	return {
		linked,
		notFound,
		waitingForLink,
		selectedDate,
		availableDates: datesQuery.data ?? [],
		empty,
		showSchedule: expanded || (showGames === null && empty),
		games,
		selectedGameId,
		gameDetail: gameQuery.data?.detail,
		gameOdds: gameQuery.data?.odds ?? null,
		selectedGame,
		isGameLive: isLiveStatus(selectedGame?.status ?? ""),
		offline,
		canPoll,
		lastUpdated: gameQuery.dataUpdatedAt,
		isScheduleLoading: needSlate && slateQuery.isLoading,
		isRefreshing,
		isGameLoading: gameQuery.isLoading,
		errorMsg,
		refresh,
	};
}
