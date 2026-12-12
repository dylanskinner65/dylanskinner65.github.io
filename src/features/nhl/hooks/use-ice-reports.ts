import { focusManager, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { type IceReports, loadIceReports } from "@/features/nhl/api/lineup";
import type { Game } from "@/features/nhl/types";
import { isLiveStatus } from "@/features/nhl/utils/links";
import { isFinal } from "@/features/nhl/utils/plays";

const REPORT_INTERVAL = 45_000;

export function useIceReports(
	game: Game,
	isPolling: boolean,
	offline: boolean,
) {
	const section = useRef<HTMLElement>(null);
	const [nearby, setNearby] = useState(false);
	useEffect(() => {
		if (!section.current) return;
		const observer = new IntersectionObserver(
			([entry]) => setNearby(entry.isIntersecting),
			{ rootMargin: "320px 0px" },
		);
		observer.observe(section.current);
		return () => observer.disconnect();
	}, []);
	const visible = useSyncExternalStore(focusManager.subscribe, () =>
		focusManager.isFocused(),
	);
	const live = isLiveStatus(game.status);
	const query = useQuery<IceReports>({
		// Fetch once more at the final horn, even if the live reports are fresh.
		queryKey: ["nhl", "ice", game.game_id, isFinal(game)],
		placeholderData: (previous) =>
			previous?.gameId === game.game_id ? previous : undefined,
		queryFn: async ({ signal }) => {
			const reports = await loadIceReports(game.game_id, signal);
			// An empty refresh must not evict the last usable report.
			if (!reports.plays && !reports.home && !reports.away)
				throw new Error("No NHL reports available");
			return reports;
		},
		enabled: ({ state }) =>
			nearby && visible && !offline && (isPolling || !live || !state.data),
		retry: false,
		staleTime: live ? REPORT_INTERVAL : Infinity,
		refetchInterval: live && isPolling ? REPORT_INTERVAL : false,
	});
	return { section, query };
}
