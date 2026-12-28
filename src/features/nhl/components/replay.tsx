import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { HockeyRink } from "@/features/nhl/components/hockey-rink";
import type { Game, PlayEvent } from "@/features/nhl/types";
import { playTeam } from "@/features/nhl/utils/play-feed";
import { playClock } from "@/features/nhl/utils/plays";
import {
	biggestSwings,
	replayTitle,
	situation,
} from "@/features/nhl/utils/replay";
import { type Shot, shotForPlay } from "@/features/nhl/utils/shots";
import { playChange } from "@/features/nhl/utils/timeline";
import { cn } from "@/lib/utils";

interface ReplayProps {
	game: Game;
	plays: PlayEvent[];
	index: number;
	activeIndex: number;
	onSelectPlay: (index: number) => void;
}

// Without a selected play, the steps start before the first one.
const NONE = -1;

function ShotDetail({ shot }: { shot: Shot }) {
	const { side, point, distance, outcome, play } = shot;
	if (!point || !side) return null;
	const net = side === "home" ? 89 : -89;
	// Keep long shots on the full rink, in their actual zone.
	const end = Math.sign(net) * point.x > 15 ? side : undefined;
	// Place the distance toward center ice, clear of the line to the net.
	const labelX = Math.max(18, Math.min(82, Math.abs(point.x) - 22));
	const caption = [
		(outcome === "Goal" ? play.scorerName : play.shooterName) ??
			(outcome === "Goal" ? "Unknown scorer" : "Unknown shooter"),
		distance === null ? "Location of block" : `${distance} ft from goal`,
	].join(" · ");
	return (
		<figure className="mx-auto w-full max-w-66 @2xl:max-w-84">
			<div className="relative">
				<HockeyRink label={caption} end={end}>
					<g fill="currentColor" style={{ color: `var(--${side})` }}>
						{outcome === "Goal" && (
							<>
								<line
									x1={point.x}
									y1={point.y}
									x2={net}
									y2={0}
									stroke="currentColor"
									strokeWidth=".65"
									strokeDasharray="1.6 1.1"
								/>
								<circle cx={net} r="1.15" />
							</>
						)}
						<circle cx={point.x} cy={point.y} r="4.8" fillOpacity=".14" />
						<circle
							cx={point.x}
							cy={point.y}
							r="2.1"
							stroke="var(--ice)"
							strokeWidth=".55"
						/>
					</g>
				</HockeyRink>
				{end && distance != null && (
					<span
						aria-hidden="true"
						className={cn(
							"absolute -translate-y-1/2 rounded-sm bg-card/90 px-1 font-mono text-xs text-muted-foreground @2xl:text-sm",
							end === "home" ? "-translate-x-1/2" : "translate-x-1/2",
						)}
						style={{
							[end === "home" ? "left" : "right"]: `${(labelX / 91) * 100}%`,
							top: `${50 + ((point.y + (point.y > 0 ? -10 : 10)) / 87) * 100}%`,
						}}
					>
						{distance} ft
					</span>
				)}
			</div>
			<figcaption className="mt-2 text-center text-xs text-muted-foreground">
				{caption}
			</figcaption>
		</figure>
	);
}

function ReplayPlay({
	game,
	plays,
	activeIndex,
	compact = false,
}: ReplayProps & { compact?: boolean }) {
	const play = plays[activeIndex];
	const shot = shotForPlay(game, play, activeIndex);
	const side = playTeam(play, game);
	const goal = play.event_type === "GOAL";
	const change = playChange(play, plays[activeIndex - 1]);
	const chance = side ?? "away";
	const percent = (away: number) =>
		`${(chance === "away" ? away : 100 - away).toFixed(1)}%`;
	const details = [
		side && game[side].abbrev,
		playClock(play, true),
		goal && situation(play),
		play.shotType &&
			`${play.shotType.charAt(0).toUpperCase()}${play.shotType.slice(1)} shot`,
	]
		.filter(Boolean)
		.join(" · ");
	const assists = play.assists.map(({ name, id }) => name || `Player #${id}`);
	return (
		<div
			className={cn(
				"grid items-center gap-4 border-t py-5 @lg:gap-6 @3xl:px-6 @3xl:py-8",
				!compact && shot?.point && "@lg:grid-cols-2",
				!compact && !shot?.point && "min-h-56",
			)}
		>
			<div className="min-w-0 max-w-2xl wrap-anywhere">
				<h2
					className={cn(
						"font-serif leading-[1.1] tracking-tight text-pretty italic",
						compact
							? "text-2xl @2xl:text-3xl"
							: "text-3xl @2xl:text-4xl @4xl:text-5xl",
					)}
				>
					{replayTitle(game, play)}
				</h2>
				<p className="mt-3 text-sm leading-relaxed text-muted-foreground @3xl:text-base">
					{details}
					{goal && play.period_type !== "SO" && (
						<>
							<br />
							{assists.length
								? `Assisted by ${assists.join(" and ")}.`
								: "No assists recorded."}
						</>
					)}
					{shot && !shot.point && (
						<>
							<br />
							{play.scorerName && `${play.scorerName} · `}Location unavailable
						</>
					)}
				</p>
				{change && (
					<div className="mt-4">
						<p
							className="flex items-center gap-3 font-mono text-xl"
							style={{ color: `var(--${chance})` }}
						>
							{percent(change.from)}
							<ArrowRight className="size-4" aria-hidden />
							<span className="sr-only">to</span>
							{percent(change.to)}
						</p>
						<p className="mt-1 text-xs text-muted-foreground">
							{game[chance].abbrev} win probability
						</p>
					</div>
				)}
			</div>
			{!compact && shot && <ShotDetail shot={shot} />}
		</div>
	);
}

function ReplaySteps({ game, plays, index, onSelectPlay }: ReplayProps) {
	const goals = plays.flatMap((play, i) =>
		play.event_type === "GOAL" ? [i] : [],
	);
	const swings = biggestSwings(plays);
	const [choice, setChoice] = useState("goals");
	const mode =
		choice === "swings" && swings.length
			? "swings"
			: choice === "plays" || !goals.length
				? "plays"
				: "goals";
	const ranked = mode === "swings";
	const steps = ranked ? swings.map((s) => s.index) : goals;
	const position = mode === "plays" ? index : steps.indexOf(index);
	const count = mode === "plays" ? plays.length : steps.length;
	const unit = ranked ? "Swing" : mode === "plays" ? "Play" : "Goal";
	let previous: number | undefined;
	let next: number | undefined;
	if (mode === "plays") {
		previous = index > 0 ? index - 1 : undefined;
		next = index + 1 < plays.length ? index + 1 : undefined;
	} else if (ranked) {
		previous = steps[position - 1];
		next = steps[position + 1];
	} else {
		// A shot-map or feed selection can sit between two goals.
		previous = goals
			.slice()
			.reverse()
			.find((i) => i < index);
		next = goals.find((i) => i > index);
	}
	const label = `${unit} ${position + 1} of ${count}`;

	return (
		<div className="flex flex-wrap items-center justify-between gap-2 border-t py-3 text-sm @3xl:gap-4">
			<select
				aria-label="Step through"
				className="min-h-11 rounded-md border border-input bg-card px-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring dark:scheme-dark"
				value={mode}
				onChange={(event) => {
					const value = event.target.value;
					setChoice(value);
					if (value === "swings") onSelectPlay(swings[0].index);
					if (value === "goals" && !goals.includes(index))
						onSelectPlay(goals[0]);
				}}
			>
				{goals.length > 0 && (
					<option value="goals">
						{mode === "goals" && position >= 0 ? label : "Goals"}
					</option>
				)}
				{swings.length > 0 && (
					<option value="swings">
						{ranked && position >= 0 ? label : "Biggest swings"}
					</option>
				)}
				<option value="plays">
					{mode === "plays" && position >= 0 ? label : "All plays"}
				</option>
			</select>
			{steps.length > 0 && (
				<div className="order-first flex w-full flex-wrap gap-px @xs:gap-1 @3xl:order-none @3xl:w-auto @3xl:flex-1">
					{steps.map((i, rank) => {
						const play = plays[i];
						const score =
							play.period_type === "SO"
								? "SO"
								: `${play.away_score}–${play.home_score}`;
						const delta = swings[rank]?.delta;
						const text = ranked
							? `${delta > 0 ? "+" : ""}${delta.toFixed(1)}`
							: score;
						return (
							<button
								type="button"
								key={play.eventId}
								aria-pressed={index === i}
								className="relative min-h-11 min-w-11 flex-1 rounded-md font-mono text-xs text-muted-foreground after:absolute after:inset-x-0 after:bottom-1.5 after:h-0.5 after:rounded-sm after:bg-border hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground aria-pressed:after:bg-primary"
								aria-label={`${ranked ? `Swing ${rank + 1}, ${game.away.abbrev} ${text} percentage points` : `Goal ${rank + 1}, ${score}`}, ${playClock(play)}, ${replayTitle(game, play)}`}
								onClick={() => onSelectPlay(i)}
							>
								{text}
							</button>
						);
					})}
				</div>
			)}
			<div className="ml-auto flex gap-1">
				<Button
					variant="outline"
					size="icon-lg"
					className="size-11 aria-disabled:pointer-events-none aria-disabled:opacity-50"
					aria-label={`Previous ${unit.toLowerCase()}`}
					aria-disabled={previous == null}
					onClick={() => previous != null && onSelectPlay(previous)}
				>
					<ChevronLeft />
				</Button>
				<Button
					variant="outline"
					size="icon-lg"
					className="size-11 aria-disabled:pointer-events-none aria-disabled:opacity-50"
					aria-label={`Next ${unit.toLowerCase()}`}
					aria-disabled={next == null}
					onClick={() => next != null && onSelectPlay(next)}
				>
					<ChevronRight />
				</Button>
			</div>
			{ranked && (
				<p className="w-full text-xs text-muted-foreground">
					{game.away.abbrev} win chance in percentage points, ranked by size.
					Only consecutive live estimates count.
				</p>
			)}
		</div>
	);
}

/** The steps stay in place, with their focus, while a requested play is
 * missing. A correction can remove it and a later update can bring it back. */
export function Replay({
	index: pinned,
	activeIndex: shown,
	...rest
}: Omit<ReplayProps, "index" | "activeIndex"> & {
	index: number | null;
	activeIndex: number | null;
}) {
	const index = pinned ?? NONE;
	const activeIndex = shown ?? index;
	const props = { ...rest, index, activeIndex };
	const { game, plays } = rest;
	const preview = activeIndex !== index;
	const pinnedShot =
		preview && pinned !== null ? shotForPlay(game, plays[index], index) : null;
	return (
		<section aria-label="Replay">
			{/* The pinned play reserves the space while scrubbing. A shorter
			    preview must not pull the chart out from under the pointer. */}
			{pinned !== null && (
				<div className="relative">
					<div className={cn(preview && "invisible")}>
						<ReplayPlay {...props} activeIndex={index} />
					</div>
					{preview && (
						<div className="absolute inset-0 grid items-center overflow-auto">
							<ReplayPlay {...props} compact={!pinnedShot?.point} />
						</div>
					)}
				</div>
			)}
			<ReplaySteps {...props} />
		</section>
	);
}
