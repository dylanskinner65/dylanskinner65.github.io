import { skipToken, useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { loadForecasts } from "@/features/nhl/api/games";
import type { Game } from "@/features/nhl/types";
import { isPregame } from "@/features/nhl/utils/plays";
import { getSupabase } from "@/lib/supabase";

const FIVE_MINUTES = 5 * 60_000;

export function useForecasts(game: Game | undefined, polling: boolean) {
	const db = getSupabase();
	const id = game?.game_id;
	const upcoming = !!game && isPregame(game);
	const query = useQuery({
		queryKey: ["nhl", "forecasts", id, game?.start_time],
		queryFn:
			db && id != null
				? ({ signal }) => loadForecasts(db, id, signal)
				: skipToken,
		retry: false,
		staleTime: polling ? FIVE_MINUTES : Infinity,
		gcTime: 30 * 60_000,
		refetchInterval: polling && upcoming ? FIVE_MINUTES : false,
		refetchOnWindowFocus: polling,
	});

	// Reconcile once at puck drop without tying history to the live play poll.
	const previous = useRef<number | undefined>(undefined);
	const { refetch } = query;
	useEffect(() => {
		if (id != null && previous.current === id && !upcoming) refetch();
		previous.current = upcoming ? id : undefined;
	}, [id, upcoming, refetch]);
	return query;
}
