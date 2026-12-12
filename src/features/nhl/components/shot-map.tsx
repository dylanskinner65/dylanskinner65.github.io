import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { HockeyRink } from "@/features/nhl/components/hockey-rink";
import type { Game, PlayEvent } from "@/features/nhl/types";
import { periodLabel } from "@/features/nhl/utils/plays";
import {
	type Outcome,
	type Shot,
	shotsThrough,
} from "@/features/nhl/utils/shots";

export interface ShotMapProps {
	game: Game;
	trajectory: PlayEvent[];
	activeIndex: number | null;
	previewIndex: number | null;
	onSelectPlay: (index: number | null) => void;
	allowFullGame?: boolean;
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

export function ShotMap(props: ShotMapProps) {
	return <GameShots key={props.game.game_id} {...props} />;
}

function GameShots({
	game,
	trajectory,
	activeIndex,
	previewIndex,
	onSelectPlay,
	allowFullGame = true,
}: ShotMapProps) {
	// Follow selected attempts until the reader chooses an explicit filter.
	const [outcomeFilter, setMode] = useState<string | null>(null);
	const activeType =
		activeIndex === null ? null : trajectory[activeIndex]?.event_type;
	const mode =
		outcomeFilter ??
		(activeType === "BLOCKED-SHOT" || activeType === "MISSED-SHOT"
			? "All attempts"
			: "On target");
	const [expanded, setExpanded] = useState(false);
	const [team, setTeam] = useState("");
	const [period, setPeriod] = useState("");
	const [type, setType] = useState("");
	const shots = shotsThrough(
		game,
		trajectory,
		allowFullGame ? null : activeIndex,
	);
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
	// Preview a mark without changing the pinned filters or moving the chart.
	const selected = matches.find(
		(shot) => shot.index === (previewIndex ?? activeIndex),
	);
	const points = matches.filter((shot) => shot.point);
	// Paint goals above other marks and the selected play last.
	const layer = (shot: Shot) =>
		shot === selected ? 2 : Number(shot.outcome === "Goal");
	points.sort((a, b) => layer(a) - layer(b));
	const missing = matches.length - points.length;
	const label = `${points.length} mapped attempts. ${game.away.abbrev} attacks left, ${game.home.abbrev} attacks right.`;
	return (
		<section
			aria-label="Shot map"
			className="grid grid-cols-[minmax(0,1fr)] gap-3 border-t py-3 text-sm @3xl:grid-cols-[1fr_auto]"
		>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h2 className="hidden font-serif text-2xl italic @md:block">
					{mode === "On target"
						? "Shots on goal"
						: mode === "Blocks"
							? "Blocked attempts"
							: mode === "Missed"
								? "Missed shots"
								: mode}
				</h2>
				<div className="flex w-full items-center justify-between gap-2 @md:w-auto">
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
				<div className="col-span-full grid grid-cols-2 gap-2 @lg:grid-cols-4">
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
							setMode(null);
						}}
					>
						Reset
					</Button>
				</div>
			)}
			<figure className="col-span-full mx-auto w-full max-w-[760px]">
				<HockeyRink label={label}>
					{points.map(
						(shot) =>
							shot.point &&
							shot.side && (
								// biome-ignore lint/a11y/noStaticElementInteractions: the native select below includes every attempt, even coincident marks
								<g
									key={shot.index}
									className="group cursor-pointer"
									style={{ color: `var(--${shot.side})` }}
									transform={`translate(${shot.point.x} ${shot.point.y})`}
									onClick={() => onSelectPlay(shot.index)}
								>
									<title>{shotName(game, shot)}</title>
									<g className="scale-150 @md:scale-100">
										<circle
											r="3"
											fill="transparent"
											stroke="transparent"
											strokeWidth="12"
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
							className={`flex items-center gap-1 font-medium ${side === "home" ? "order-1" : ""}`}
							style={{ color: `var(--${side})` }}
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

			{outcomes.includes("Blocked") && (
				<p className="col-span-full text-center text-xs text-muted-foreground">
					Squares mark where the puck was blocked. Colors identify the shooting
					team.
				</p>
			)}
			{missing > 0 && (
				<p className="col-span-full text-center text-xs text-muted-foreground">
					{missing} {missing === 1 ? "attempt has" : "attempts have"} no map
					location.
				</p>
			)}
			<div className="flex min-h-11 items-center justify-between gap-2 @3xl:col-start-2 @3xl:row-start-1">
				{matches.length ? (
					<select
						aria-label="Inspect attempt"
						className={`${control} w-0 flex-1 truncate @3xl:w-48`}
						value={selected?.index ?? ""}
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
						className="min-h-11 px-1"
						aria-label="Clear selected attempt"
						onClick={() => onSelectPlay(null)}
					>
						Clear
					</Button>
				)}
			</div>
		</section>
	);
}
