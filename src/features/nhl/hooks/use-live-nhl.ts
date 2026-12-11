import type { SupabaseClient } from "@supabase/supabase-js";
import { useQuery } from "@tanstack/react-query";
import {
	type LinkedGame,
	loadGame,
	loadGameDates,
	loadSlate,
} from "@/features/nhl/api/games";
import type { Game } from "@/features/nhl/types";
import {
	isLiveStatus,
	isNhlDate,
	nhlDate,
	parseGameId,
	shiftNhlDate,
} from "@/features/nhl/utils/links";
import { getSupabase } from "@/lib/supabase";

const NOT_CONFIGURED =
	"Live NHL data is unavailable: Supabase credentials are not configured for this deployment.";
const POLL_MS = 15_000;

const errorText = (err: unknown) =>
	err instanceof Error ? err.message : String(err);

interface UseLiveNhlOptions {
	/** The `:date` route param, if any. */
	date: string | undefined;
	/** The `:gameId` route param, if any. */
	routeGameId: string | undefined;
	/** Whether the reader turned on real-time polling for live games. */
	isPolling: boolean;
}

export function useLiveNhl({
	date,
	routeGameId,
	isPolling,
}: UseLiveNhlOptions) {
	// Null when the Supabase env vars are missing; the live-nhl route shows an error
	// state instead of this component in that case, and every query is disabled.
	const supabase = getSupabase();
	const today = nhlDate();

	// Data. The URL decides what is selected; TanStack Query loads, caches and
	// polls it, and drops responses for selections the reader has moved past.
	const gameQueryOptions = (id: number | null) => ({
		queryKey: ["nhl", "game", id],
		queryFn: () => loadGame(supabase as SupabaseClient, id as number),
		enabled: supabase !== null && id !== null,
		refetchInterval: (query: { state: { data?: LinkedGame | null } }) =>
			isPolling && isLiveStatus(query.state.data?.game.status ?? "")
				? POLL_MS
				: false,
	});

	const linkedId = parseGameId(routeGameId);
	const linkedQuery = useQuery(gameQueryOptions(linkedId));
	const linked = linkedQuery.data ?? null;
	const notFound =
		Boolean(routeGameId) &&
		(linkedId === null || (linkedQuery.isSuccess && linked === null));

	// A game link shows its own NHL date; wait for it rather than loading today first.
	const slateDate = routeGameId
		? (linked?.date ?? (notFound || linkedQuery.isError ? today : null))
		: date && isNhlDate(date)
			? date
			: today;
	const selectedDate = slateDate ?? today;

	const datesQuery = useQuery({
		queryKey: ["nhl", "dates"],
		queryFn: () => loadGameDates(supabase as SupabaseClient),
		enabled: supabase !== null,
		staleTime: 5 * 60_000,
	});
	const availableDates = datesQuery.data ?? [shiftNhlDate(today, -1), today];

	const slateQuery = useQuery({
		queryKey: ["nhl", "slate", slateDate],
		queryFn: () => loadSlate(supabase as SupabaseClient, slateDate as string),
		enabled: supabase !== null && slateDate !== null,
		refetchInterval: (query: { state: { data?: Game[] } }) =>
			isPolling && query.state.data?.some((game) => isLiveStatus(game.status))
				? POLL_MS
				: false,
	});
	const games = slateQuery.data ?? [];

	const selectedGameId = routeGameId ? linkedId : (games[0]?.game_id ?? null);
	// Same cache entry as linkedQuery on game links; loads the first game on day pages.
	const gameQuery = useQuery(gameQueryOptions(selectedGameId));
	const gameDetail = gameQuery.data?.detail ?? null;
	const gameOdds = gameQuery.data?.odds ?? null;
	const selectedGame =
		gameQuery.data?.game ?? games.find((g) => g.game_id === selectedGameId);
	const isGameLive = isLiveStatus(selectedGame?.status ?? "");

	const isOnline = !slateQuery.isError && !gameQuery.isError;
	const isScheduleLoading = slateDate === null || slateQuery.isLoading;
	const isRefreshing = slateQuery.isFetching || gameQuery.isFetching;
	const errorMsg = !supabase
		? NOT_CONFIGURED
		: slateQuery.isError
			? `Error communicating with Supabase database: ${errorText(slateQuery.error)}`
			: gameQuery.isError
				? `Failed to load trajectory from Supabase: ${errorText(gameQuery.error)}`
				: slateQuery.isSuccess && games.length === 0 && !routeGameId
					? "No active or scheduled NHL games found in this date's schedule."
					: null;

	const refresh = () => {
		if (slateDate !== null) slateQuery.refetch();
		if (selectedGameId !== null) gameQuery.refetch();
	};

	return {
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
		isGameLoading: gameQuery.isLoading,
		errorMsg,
		refresh,
	};
}
