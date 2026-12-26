import { ChevronDown, UserRound } from "lucide-react";
import { type CSSProperties, useId, useState } from "react";
import { useTheme } from "@/components/theme-provider";
import { TeamLogo } from "@/features/nhl/components/team-logo";
import type { PlayEvent, Team } from "@/features/nhl/types";
import type { IceLineup, IcePlayer } from "@/features/nhl/utils/lineup";
import { creditColors, teamNickname } from "@/features/nhl/utils/teams";
import { cn } from "@/lib/utils";

function duration(seconds: number | null) {
	return seconds === null
		? "—"
		: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function count(value: number, unit: string) {
	return `${value} ${unit}${value === 1 ? "" : "s"}`;
}

function shortName(name: string) {
	return name.replace(/^(\S)\S*\s+/, "$1. ");
}

function Portrait({ player }: { player: IcePlayer }) {
	const [failed, setFailed] = useState(false);
	return (
		<span
			aria-hidden="true"
			className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-muted/75 text-muted-foreground @[19rem]/club:size-10"
		>
			{player.headshot && !failed ? (
				<img
					alt=""
					src={player.headshot}
					loading="lazy"
					className="size-full object-cover"
					onError={() => setFailed(true)}
				/>
			) : (
				<UserRound className="size-5" />
			)}
		</span>
	);
}

// An expanded row at the bottom of a scrollable box score would otherwise
// open below the visible part of the table.
function revealStats(row: HTMLTableRowElement | null) {
	row?.scrollIntoView({ block: "nearest" });
}

function PlayerRow({ player, box }: { player: IcePlayer; box: boolean }) {
	const [open, setOpen] = useState(false);
	const detailsId = useId();
	const goalie = player.position === "G";
	const goal = player.credit === "Goal";
	const draws = player.wins + player.losses;
	return (
		<>
			<tr
				className={cn(
					"relative border-t has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring",
					goalie && "border-foreground/25",
					!goal && "hover:bg-muted/60",
					goal &&
						"bg-(--mark)/12 hover:bg-(--mark)/14 dark:bg-(--mark)/8 dark:hover:bg-(--mark)/10",
				)}
			>
				<th
					id={`${detailsId}-name`}
					scope="row"
					className="text-left font-normal"
				>
					<button
						type="button"
						aria-expanded={open}
						aria-controls={open ? detailsId : undefined}
						onClick={() => setOpen(!open)}
						// biome-ignore lint/plugin/no-custom-focus-styles: the row around this button shows the ring, through has-focus-visible.
						className={cn(
							"flex min-h-14 w-full cursor-pointer items-center gap-1.5 py-1 text-left after:absolute after:inset-0 focus-visible:outline-none @[19rem]/club:gap-2",
							goal && "border-l-2 border-(--mark) pl-1",
							goalie && "min-h-15",
						)}
					>
						<Portrait key={player.headshot} player={player} />
						<span className="min-w-0">
							<span
								aria-hidden="true"
								className="block truncate font-medium tracking-tight"
							>
								{shortName(player.name)}
							</span>
							<span className="sr-only">{player.name}</span>
							<span className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
								<span>
									{player.number !== null && `#${player.number} · `}
									{player.position}
								</span>
								{player.credit && (
									<span className="font-semibold text-(--club)">
										{player.credit}
									</span>
								)}
								<ChevronDown
									aria-hidden="true"
									className={cn("size-3.5", open && "rotate-180")}
								/>
							</span>
						</span>
					</button>
				</th>
				{goalie ? (
					<td
						colSpan={4}
						headers={`${detailsId}-name`}
						className="pr-1 text-right"
					>
						{count(player.saves, "save")} · {player.against - player.saves}{" "}
						<span aria-hidden="true" title="Goals against">
							GA
						</span>
						<span className="sr-only">goals against</span>
					</td>
				) : (
					<>
						<td className={goal ? "font-bold text-(--club)" : undefined}>
							{player.goals}
						</td>
						<td
							className={
								player.credit === "Assist"
									? "font-bold text-(--club)"
									: undefined
							}
						>
							{player.assists}
						</td>
						<td>{player.shots}</td>
						<td className="pr-1 text-right font-mono">
							{duration(box ? player.toi : player.shift)}
						</td>
					</>
				)}
			</tr>
			{open && (
				<tr id={detailsId} ref={box ? revealStats : undefined}>
					<td
						colSpan={5}
						className="bg-muted/50 px-2 py-3 text-left text-xs leading-relaxed wrap-anywhere"
					>
						<strong className="font-semibold">{player.name}</strong>
						{" · "}Time on ice {duration(player.toi)}
						<p>
							{goalie
								? player.against
									? `${count(player.against, "shot")} faced · ${((100 * player.saves) / player.against).toFixed(1)}% saved`
									: "No shots faced"
								: `${count(player.attempts, "shot attempt")} · ${count(player.hits, "hit")}${draws ? ` · ${player.wins} of ${draws} faceoffs won` : ""}`}
						</p>
					</td>
				</tr>
			)}
		</>
	);
}

type Side = "away" | "home";

function strength(line: IceLineup, side: Side) {
	const players = line[side].players;
	if (line.mode === "box")
		return players.length > 6
			? `Scroll for all ${players.length} players`
			: `${players.length} players`;
	const opponents = line[side === "away" ? "home" : "away"].players;
	const hasGoalie = (player: IcePlayer) => player.position === "G";
	const skaterCount = players.filter((player) => !hasGoalie(player)).length;
	const skaters = `${skaterCount} skaters`;
	if (!players.some(hasGoalie)) return `Empty net · ${skaters}`;
	if (!opponents.some(hasGoalie) || players.length === opponents.length)
		return skaters;
	return `${players.length > opponents.length ? "Power play" : "Penalty kill"} · ${skaters}`;
}

export function IceTeamTable({
	team,
	side,
	line,
	play,
}: {
	team: Team;
	side: Side;
	line: IceLineup;
	play: PlayEvent | undefined;
}) {
	const id = useId();
	const { resolvedTheme } = useTheme();
	const colors = creditColors(team, resolvedTheme);
	const { players, penalties } = line[side];
	const box = line.mode === "box";
	// Keep the report order on a play. Group the final roster by skaters
	// and goalies, with point leaders first.
	const rows = box
		? [...players].sort(
				(a, b) =>
					Number(a.position === "G") - Number(b.position === "G") ||
					b.goals + b.assists - a.goals - a.assists ||
					b.shots - a.shots ||
					b.against - a.against,
			)
		: players;
	return (
		<div
			style={{ "--mark": colors.mark, "--club": colors.ink } as CSSProperties}
			className={cn(
				"@container/club min-w-0",
				side === "home" &&
					"relative border-t pt-3 @[41rem]/ice:border-0 @[41rem]/ice:pt-0 @[41rem]/ice:before:absolute @[41rem]/ice:before:inset-y-0 @[41rem]/ice:before:-left-4.5 @[41rem]/ice:before:border-l before:border-border",
			)}
		>
			<div className="flex min-h-12 items-center gap-2 @[41rem]/ice:mb-1">
				<TeamLogo team={team} className="size-10" />
				<h3
					id={id}
					className="font-sans text-lg font-semibold tracking-tight [font-variation-settings:normal]"
				>
					{teamNickname(team)}
				</h3>
				<span className="ml-auto text-right text-xs text-muted-foreground">
					{strength(line, side)}
				</span>
			</div>
			<div
				className={box ? "max-h-94.5 scroll-pt-8 overflow-y-auto" : undefined}
			>
				<table className="w-full table-fixed text-center" aria-labelledby={id}>
					<thead
						className={cn(
							"bg-card text-xs text-muted-foreground",
							box && "sticky top-0 z-10",
						)}
					>
						<tr className="h-8 [&>th]:font-medium">
							<th scope="col" className="text-left">
								Player
							</th>
							<th
								scope="col"
								className="w-6 @[19rem]/club:w-7"
								aria-label="Goals"
							>
								G
							</th>
							<th
								scope="col"
								className="w-6 @[19rem]/club:w-7"
								aria-label="Assists"
							>
								A
							</th>
							<th
								scope="col"
								className="w-9 @[19rem]/club:w-11"
								aria-label="Shots on goal"
							>
								SOG
							</th>
							<th
								scope="col"
								className="w-13 pr-1 text-right"
								aria-label={box ? "Time on ice" : "Current shift"}
							>
								{box ? "TOI" : "Shift"}
							</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((player) => (
							<PlayerRow key={player.id} player={player} box={box} />
						))}
					</tbody>
				</table>
			</div>
			{penalties.length > 0 && (
				<div className="border-t pt-3 pr-1 @[41rem]/ice:pt-4">
					<h4 className="mb-1 font-sans text-xs font-medium tracking-normal text-muted-foreground [font-variation-settings:normal]">
						{play?.event_type === "GOAL"
							? "In the box at the goal"
							: "In the box"}
					</h4>
					{penalties.map(({ name, reason, minutes }) => (
						<p
							key={`${name}-${reason}-${minutes}`}
							className="flex min-h-6 items-center justify-between gap-2"
						>
							<span>{shortName(name)}</span>
							<span className="text-right text-xs text-muted-foreground">
								{reason.charAt(0).toUpperCase() + reason.slice(1)} · {minutes}{" "}
								min
							</span>
						</p>
					))}
				</div>
			)}
		</div>
	);
}
