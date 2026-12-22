import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { loadForecasts } from "@/features/nhl/api/games";
import type { Game } from "@/features/nhl/types";
import { forecastDelay, matchesStart } from "@/features/nhl/utils/forecasts";
import { isPregame } from "@/features/nhl/utils/plays";
import { getSupabase } from "@/lib/supabase";

const FIVE_MINUTES = 5 * 60_000;

export function useForecasts(game: Game | undefined, polling: boolean) {
	const db = getSupabase();
	const id = game?.game_id;
	const upcoming = !!game && isPregame(game);
	const client = useQueryClient();
	const query = useQuery({
		queryKey: ["nhl", "forecasts", id, game?.start_time],
		queryFn:
			db && id != null
				? ({ signal }) => loadForecasts(db, id, signal)
				: skipToken,
		retry: false,
		staleTime: polling ? FIVE_MINUTES : Infinity,
		gcTime: 30 * 60_000,
		refetchInterval: ({ state }) =>
			polling && upcoming
				? forecastDelay(state.data?.at(-1)?.forecast_date)
				: false,
		refetchOnWindowFocus: polling,
		refetchOnReconnect: polling,
	});

	// Reconcile once at puck drop without tying history to the live play poll.
	const previous = useRef<number | undefined>(undefined);
	const { refetch } = query;
	useEffect(() => {
		if (polling && id != null && previous.current === id && !upcoming)
			refetch({ cancelRefetch: false });
		previous.current = upcoming ? id : undefined;
	}, [id, upcoming, polling, refetch]);

	// A new publication can reveal a schedule correction before the game
	// query notices it. Remember the observation, even if the start still
	// disagrees after a refresh, so a persistent discrepancy cannot loop.
	const seen = useRef<{ id: number; date?: string; checked?: string }>(null);
	const latest = query.data?.at(-1);
	useEffect(() => {
		if (!game || !upcoming || !polling || !query.isSuccess) return;
		const prior = seen.current?.id === game.game_id ? seen.current : null;
		const date = latest?.forecast_date;
		const mismatch = latest && !matchesStart(latest, game.start_time);
		const changed = prior && date && prior.date !== date;
		const token = latest && `${date}/${latest.scheduled_start}`;
		const check = token && (changed || mismatch) && prior?.checked !== token;
		seen.current = {
			id: game.game_id,
			date,
			checked: check ? token : prior?.checked,
		};
		if (check)
			client.invalidateQueries(
				{ queryKey: ["nhl", "game", game.game_id], exact: true },
				{ cancelRefetch: false },
			);
	}, [game, upcoming, polling, query.isSuccess, latest, client]);
	return query;
}
