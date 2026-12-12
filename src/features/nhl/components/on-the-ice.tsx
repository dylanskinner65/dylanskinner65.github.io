import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { IceTeamTable } from "@/features/nhl/components/ice-team";
import { useIceReports } from "@/features/nhl/hooks/use-ice-reports";
import type { Game, GameDetail } from "@/features/nhl/types";
import { lineup } from "@/features/nhl/utils/lineup";
import { isFinal, playClock } from "@/features/nhl/utils/plays";
import { cn } from "@/lib/utils";

interface OnTheIceProps {
	game: Game;
	detail: GameDetail;
	activeIndex: number | null;
	previewing: boolean;
	isPolling: boolean;
	offline: boolean;
}

export function OnTheIce({
	game,
	detail,
	activeIndex,
	previewing,
	isPolling,
	offline,
}: OnTheIceProps) {
	const { section, query } = useIceReports(game, isPolling, offline);
	const final = isFinal(game);
	const index =
		final &&
		(activeIndex === null ||
			detail.trajectory[activeIndex]?.event_type === "GAME-END")
			? null
			: (activeIndex ?? detail.trajectory.length - 1);
	const play = index === null ? undefined : detail.trajectory[index];
	const line = useMemo(
		() => lineup(game, detail, query.data, index),
		[game, detail, query.data, index],
	);
	const unavailable = line.mode === "unavailable";
	const loading = query.isPending && !offline;
	const missingTime = [...line.away.players, ...line.home.players].some(
		(player) =>
			player.position !== "G" &&
			(player.toi === null || (play && player.shift === null)),
	);

	let notice = "";
	if (loading) {
		notice = unavailable ? "Loading the lineup…" : "Loading ice times…";
	} else if (unavailable) {
		notice = play
			? "The lineup isn’t available for this play."
			: "Player stats aren’t available for this game.";
	} else if (missingTime) {
		notice = "A dash means ice time is unavailable.";
	} else if (offline || query.isRefetchError) {
		notice = "Showing the last available report.";
	}

	return (
		<section
			ref={section}
			aria-labelledby="ice-heading"
			className="@container/ice [overflow-anchor:none] border-t pt-3 pb-2 text-sm tabular-nums @[41rem]:pt-4 @[41rem]:pb-5"
		>
			<div className="mb-2 flex items-center justify-between gap-2 @[41rem]/ice:mb-3">
				<h2
					id="ice-heading"
					className="font-serif text-xl italic tracking-tight @[41rem]/ice:text-2xl"
				>
					{play ? "On the ice" : "Player stats"}
				</h2>
				<span
					className={cn("text-xs text-muted-foreground", play && "font-mono")}
				>
					{play ? playClock(play, true) : "Final"}
				</span>
			</div>
			{!unavailable && (
				<div className="grid gap-4 @[41rem]/ice:grid-cols-2 @[41rem]/ice:gap-9">
					{(["away", "home"] as const).map((side) => (
						<IceTeamTable
							key={side}
							team={game[side]}
							line={line}
							side={side}
							play={play}
						/>
					))}
				</div>
			)}
			{notice && (
				<div
					className={cn(
						"flex min-h-11 items-center justify-between gap-2 text-xs text-muted-foreground",
						loading &&
							unavailable &&
							"items-start min-h-[54rem] @[41rem]/ice:min-h-106",
					)}
				>
					<span role={previewing ? undefined : "status"}>{notice}</span>
					{!offline && !loading && (
						<Button
							variant="link"
							size="sm"
							className="min-h-11"
							onClick={() => query.refetch()}
							disabled={query.isFetching}
						>
							{query.isFetching ? "Retrying…" : "Retry"}
						</Button>
					)}
				</div>
			)}
		</section>
	);
}
