import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { HockeyRink } from "@/features/nhl/components/hockey-rink";
import type { Game, PlayEvent } from "@/features/nhl/types";
import { periodLabel, probabilityLabel } from "@/features/nhl/utils/plays";
import {
	type Outcome,
	type Shot,
	shotsThrough,
} from "@/features/nhl/utils/shots";
import { getTeamColor, teamInkVars } from "@/features/nhl/utils/teams";

export interface ShotMapProps {
	game: Game;
	trajectory: PlayEvent[];
	activeIndex: number | null;
	onSelectPlay: (index: number | null) => void;
	allowFullGame?: boolean;
	homeColor?: string;
	awayColor?: string;
}

const modes: Record<string, Outcome[]> = {
	"On target": ["Saved", "Goal"],
	Goals: ["Goal"],
	Missed: ["Missed"],
	Blocks: ["Blocked"],
	"All attempts": ["Saved", "Goal", "Missed", "Blocked"],
};
const control =
	"min-h-11 min-w-0 rounded-md border border-input bg-card px-2 text-sm hover:border-muted-foreground focus-visible:outline-2 focus-visible:outline-ring dark:scheme-dark";
const teamInk = "text-(--team-ink) dark:text-(--team-ink-dark)";

function Mark({ outcome }: { outcome: Outcome }) {
	switch (outcome) {
		case "Goal":
			return (
				<circle
					r="2.65"
					fill="currentColor"
					stroke="var(--ice,var(--card))"
					strokeWidth=".55"
				/>
			);
		case "Saved":
			return (
				<circle
					r="1.65"
					fill="var(--ice,var(--card))"
					stroke="currentColor"
					strokeWidth=".6"
				/>
			);
		case "Missed":
			return (
				<path
					d="M-1.5 -1.5L1.5 1.5M-1.5 1.5L1.5 -1.5"
					stroke="currentColor"
					strokeWidth=".8"
				/>
			);
		case "Blocked":
			return (
				<rect
					x="-1.55"
					y="-1.55"
					width="3.1"
					height="3.1"
					fill="currentColor"
					stroke="var(--ice,var(--card))"
					strokeWidth=".35"
				/>
			);
	}
}

function shotName(game: Game, shot: Shot) {
	const { play, side, outcome } = shot;
	const clock = play.timeRemaining ? ` · ${play.timeRemaining} left` : "";
	return `${periodLabel(play)}${clock} · ${side ? game[side].abbrev : "Unknown team"} · ${play.shooterName ?? "Unknown shooter"} · ${outcome}`;
}

function ShotDetails({ game, shot }: { game: Game; shot: Shot }) {
	const { play, side, outcome, distance, point } = shot;
	const probability = play.home_win_prob;
	const details = [
		periodLabel(play),
		play.timeRemaining && `${play.timeRemaining} left`,
		play.shotType,
		distance !== null && `${distance} ft`,
		outcome === "Blocked" &&
			play.shootingTeamId != null &&
			play.shootingTeamId === play.blockingTeamId &&
			"Blocked by teammate",
		!point && "Location unavailable",
	];
	return (
		<>
			<p className="font-medium text-balance">
				{side ? game[side].abbrev : "Unknown team"} ·{" "}
				{play.shooterName ?? "Unknown shooter"} · {outcome}
			</p>
			<p className="text-muted-foreground tabular-nums">
				{details.filter(Boolean).join(" · ")}
			</p>
			{probability !== null &&
				Number.isFinite(probability) &&
				play.prediction && (
					<p className="text-muted-foreground tabular-nums">
						{game.away.abbrev} win probability{" "}
						<span className="whitespace-nowrap">
							{(100 * (1 - probability)).toFixed(1)}%
						</span>{" "}
						({probabilityLabel(play)})
					</p>
				)}
		</>
	);
}

export function ShotMap(props: ShotMapProps) {
	return <GameShots key={props.game.game_id} {...props} />;
}

function GameShots({
	game,
	trajectory,
	activeIndex,
	onSelectPlay,
	allowFullGame = true,
	homeColor,
	awayColor,
}: ShotMapProps) {
	const [mode, setMode] = useState("On target");
	const [expanded, setExpanded] = useState(false);
	const [team, setTeam] = useState("");
	const [period, setPeriod] = useState("");
	const [type, setType] = useState("");
	const shots = shotsThrough(game, trajectory, activeIndex);
	const periods = [...new Set(shots.map((shot) => periodLabel(shot.play)))];
	const types = [
		...new Set(shots.map((shot) => shot.play.shotType ?? "Unspecified")),
	].sort();
	// Rewinding can remove an option. Never expose later shot types or periods.
	const selectedPeriod = periods.includes(period) ? period : "";
	const selectedType = types.includes(type) ? type : "";
	const filters = [team, selectedPeriod, selectedType].filter(Boolean);
	const outcomes = modes[mode];
	const matches = shots.filter(
		(shot) =>
			outcomes.includes(shot.outcome) &&
			(!team || shot.side === team) &&
			(!selectedPeriod || periodLabel(shot.play) === selectedPeriod) &&
			(!selectedType || (shot.play.shotType ?? "Unspecified") === selectedType),
	);
	const selected = matches.find((shot) => shot.index === activeIndex);
	const points = matches.filter((shot) => shot.point);
	// Paint goals above other marks and the selected play last.
	const layer = (shot: Shot) =>
		shot === selected ? 2 : Number(shot.outcome === "Goal");
	points.sort((a, b) => layer(a) - layer(b));
	const inks = {
		home: teamInkVars(
			homeColor ?? getTeamColor(game.home.name, game.home.abbrev),
		),
		away: teamInkVars(
			awayColor ?? getTeamColor(game.away.name, game.away.abbrev),
		),
	};
	const missing = matches.length - points.length;
	const label = `${points.length} mapped attempts. ${game.away.abbrev} attacks left, ${game.home.abbrev} attacks right.`;
	return (
		<section
			aria-label="Shot map"
			className="@container space-y-4 py-4 text-sm"
		>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h2 className="font-serif text-2xl italic">Shot map</h2>
				<div className="flex w-full items-center justify-between gap-2 @sm:w-auto">
					<select
						className={control}
						aria-label="Outcome"
						value={mode}
						onChange={(event) => setMode(event.target.value)}
					>
						{Object.keys(modes).map((value) => (
							<option key={value}>{value}</option>
						))}
					</select>
					<button
						type="button"
						className={`${control} inline-flex items-center gap-2 aria-expanded:bg-accent`}
						aria-expanded={expanded}
						onClick={() => setExpanded(!expanded)}
					>
						<SlidersHorizontal size={16} aria-hidden />
						Filters{filters.length > 0 && ` (${filters.length})`}
					</button>
				</div>
			</div>
			{expanded && (
				<div className="grid grid-cols-2 gap-2 @lg:grid-cols-4">
					<select
						className={control}
						value={team}
						aria-label="Shooting team"
						onChange={(event) => setTeam(event.target.value)}
					>
						<option value="">Both teams</option>
						<option value="away">{game.away.abbrev}</option>
						<option value="home">{game.home.abbrev}</option>
					</select>
					<select
						className={control}
						value={selectedPeriod}
						aria-label="Period"
						onChange={(event) => setPeriod(event.target.value)}
					>
						<option value="">All periods</option>
						{periods.map((value) => (
							<option key={value}>{value}</option>
						))}
					</select>
					<select
						className={control}
						value={selectedType}
						aria-label="Shot type"
						onChange={(event) => setType(event.target.value)}
					>
						<option value="">All types</option>
						{types.map((value) => (
							<option key={value}>{value}</option>
						))}
					</select>
					<Button
						type="button"
						variant="ghost"
						size="lg"
						className="min-h-11"
						onClick={() => {
							setTeam("");
							setType("");
							setPeriod("");
							setMode("On target");
						}}
					>
						Reset
					</Button>
				</div>
			)}
			<figure className="mx-auto max-w-[760px]">
				<HockeyRink label={label}>
					{points.map(
						(shot) =>
							shot.point &&
							shot.side && (
								// biome-ignore lint/a11y/noStaticElementInteractions: the native select below includes every attempt, even coincident marks
								<g
									key={shot.index}
									className={`group cursor-pointer ${teamInk}`}
									style={inks[shot.side]}
									transform={`translate(${shot.point.x} ${shot.point.y})`}
									onClick={() => onSelectPlay(shot.index)}
								>
									<title>{shotName(game, shot)}</title>
									<g className="scale-150 @md:scale-100">
										<circle
											r="3"
											fill="transparent"
											stroke="transparent"
											strokeWidth="6"
											vectorEffect="non-scaling-stroke"
										/>
										<circle
											pointerEvents="none"
											r="4.4"
											stroke="currentColor"
											strokeWidth=".55"
											fill="none"
											className={
												shot === selected
													? ""
													: "opacity-0 group-hover:opacity-100"
											}
										/>
										<Mark outcome={shot.outcome} />
									</g>
								</g>
							),
					)}
				</HockeyRink>
				<figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
					{(["away", "home"] as const).map((side) => (
						<span
							key={side}
							className={`flex items-center gap-1 font-medium ${side === "home" ? "order-1" : ""} ${teamInk}`}
							style={inks[side]}
						>
							<span
								className={`size-2 rounded-full bg-current ${side === "home" ? "order-last" : ""}`}
							/>
							{game[side].abbrev}{" "}
							<span className="font-mono">
								{matches.filter((shot) => shot.side === side).length}
							</span>
						</span>
					))}
					<span
						className={`flex justify-center gap-2 text-muted-foreground @md:order-none @md:w-auto ${outcomes.length > 2 ? "order-last w-full" : "order-none"}`}
					>
						{outcomes.map((outcome) => (
							<span key={outcome} className="flex items-center gap-1">
								<svg viewBox="-3 -3 6 6" className="size-3" aria-hidden="true">
									<Mark outcome={outcome} />
								</svg>
								{outcome}
							</span>
						))}
					</span>
				</figcaption>
			</figure>
			<div className="space-y-2 border-t pt-3">
				<div aria-live="polite">
					{selected && <ShotDetails game={game} shot={selected} />}
				</div>
				{outcomes.includes("Blocked") && (
					<p className="text-xs text-muted-foreground">
						Squares mark where the puck was blocked. Colors identify the
						shooting team.
					</p>
				)}
				{missing > 0 && (
					<p className="text-xs text-muted-foreground">
						{missing} {missing === 1 ? "attempt has" : "attempts have"} no map
						location.
					</p>
				)}
				<div className="flex flex-wrap items-center justify-between gap-2">
					{matches.length ? (
						<select
							aria-label="Inspect attempt"
							className={`${control} max-w-full flex-1 basis-64 truncate`}
							value=""
							onChange={(event) => onSelectPlay(Number(event.target.value))}
						>
							<option disabled value="">
								Inspect {matches.length}{" "}
								{matches.length === 1 ? "attempt" : "attempts"}
							</option>
							{matches.map((shot) => (
								<option key={shot.index} value={shot.index}>
									{shotName(game, shot)}
								</option>
							))}
						</select>
					) : (
						<p role="status">
							{shots.length
								? "No attempts match these filters."
								: "No attempts yet."}
						</p>
					)}
					{allowFullGame && activeIndex !== null && (
						<Button
							type="button"
							variant="link"
							className="min-h-11"
							onClick={() => onSelectPlay(null)}
						>
							Show full game
						</Button>
					)}
				</div>
			</div>
		</section>
	);
}
