import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { type ComponentProps, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { HockeyRink } from "@/features/nhl/components/hockey-rink";
import { ShotBrowser } from "@/features/nhl/components/shot-browser";
import type { Game, PlayEvent } from "@/features/nhl/types";
import { periodLabel } from "@/features/nhl/utils/plays";
import { shotName, shotScope } from "@/features/nhl/utils/shot-browser";
import {
	nearestShot,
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
	findNextAttempt?: (accept: (shot: Shot) => boolean) => number | undefined;
}

const modes: Record<string, Outcome[]> = {
	"On target": ["Goal", "Saved"],
	Goals: ["Goal"],
	Missed: ["Missed"],
	Blocks: ["Blocked"],
	"All attempts": ["Goal", "Saved", "Missed", "Blocked"],
};
const control =
	"h-11 min-w-0 rounded-lg border border-input bg-card px-2 text-sm font-medium hover:border-muted-foreground focus-visible:outline-2 focus-visible:outline-ring dark:scheme-dark @md:px-3";

function ShotSelect(props: ComponentProps<"select">) {
	return (
		<div className="relative min-w-0">
			<select
				{...props}
				className={`${control} block w-full appearance-none truncate pr-7 leading-normal @md:pr-8`}
			/>
			<ChevronDown
				aria-hidden
				className="pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2"
			/>
		</div>
	);
}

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
					r="1.8"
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
					fill="var(--ice,var(--card))"
					stroke="currentColor"
					strokeWidth=".65"
				/>
			);
	}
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
	findNextAttempt,
}: ShotMapProps) {
	const filterId = useId();
	const [outcomeFilter, setMode] = useState<string | null>(null);
	const [expanded, setExpanded] = useState(false);
	const [team, setTeam] = useState("");
	const [period, setPeriod] = useState("");
	const [type, setType] = useState("");
	// Match the scoreboard, but keep the full filter and navigation options
	// unless future plays are hidden. A preview can rewind that limit too.
	const through = allowFullGame
		? (previewIndex ?? activeIndex)
		: Math.min(previewIndex ?? Infinity, activeIndex ?? -1);
	const play = through === null ? null : trajectory[through];
	const shots = shotsThrough(game, trajectory, allowFullGame ? null : through);
	const scope = shotScope(game, play, allowFullGame);
	// The pin is already revealed. An earlier hover should not flip its filter.
	const active = activeIndex === null ? null : trajectory[activeIndex];
	const mode =
		outcomeFilter ??
		(active?.period_type !== "SO" &&
		(active?.event_type === "BLOCKED-SHOT" ||
			active?.event_type === "MISSED-SHOT")
			? "All attempts"
			: "On target");
	const periods = [...new Set(shots.map((shot) => periodLabel(shot.play)))];
	const types = [
		...new Set(shots.map((shot) => shot.play.shotType ?? "Unspecified")),
	].sort();
	// Rewinding can remove an option. Never expose later shot types or periods.
	const selectedPeriod = periods.includes(period) ? period : "";
	const selectedType = types.includes(type) ? type : "";
	const filters = [team, selectedPeriod, selectedType].filter(Boolean);
	const outcomes = modes[mode];
	const accepts = (shot: Shot) =>
		outcomes.includes(shot.outcome) &&
		(!team || shot.side === team) &&
		(!selectedPeriod || periodLabel(shot.play) === selectedPeriod) &&
		(!selectedType || (shot.play.shotType ?? "Unspecified") === selectedType);
	const options = shots.filter(accepts);
	const matches = options.filter(
		(shot) => through === null || shot.index <= through,
	);
	function selectAttempt(index: number | null) {
		// Keep the list stable when stepping from a miss or block to a save.
		if (index !== null && mode === "All attempts") setMode(mode);
		onSelectPlay(index);
	}

	const points = matches.filter((shot) => shot.point);
	// Paint goals above other marks and the selected play last.
	const layer = (shot: Shot) =>
		shot.index === through ? 2 : Number(shot.outcome === "Goal");
	points.sort((a, b) => layer(a) - layer(b));
	const missing = matches.length - points.length;
	const mapCount = missing
		? `${points.length} mapped · ${missing} unmapped`
		: !matches.length && options.length
			? "Matches later in game"
			: `${points.length} mapped`;
	const label = `${scope}. ${points.length} mapped ${points.length === 1 ? "attempt" : "attempts"}. ${game.away.abbrev} attacks left, ${game.home.abbrev} attacks right.`;
	return (
		<section
			aria-label="Shot map"
			className="mx-auto grid w-full max-w-[780px] grid-cols-[minmax(0,1fr)] gap-3 border-t pt-3 text-sm"
		>
			<div className="grid grid-cols-2 items-center gap-2 @[22rem]:grid-cols-[1fr_auto_auto]">
				<h2 className="hidden font-serif text-xl italic tracking-tight @[22rem]:block @md:text-2xl">
					Shot map
				</h2>
				<ShotSelect
					aria-label="Outcome"
					value={mode}
					onChange={(event) => setMode(event.target.value)}
				>
					{Object.keys(modes).map((value) => (
						<option key={value}>{value}</option>
					))}
				</ShotSelect>
				<button
					type="button"
					className={`${control} inline-flex items-center justify-center gap-2 aria-expanded:bg-accent`}
					aria-expanded={expanded}
					aria-controls={filterId}
					onClick={() => setExpanded(!expanded)}
				>
					<SlidersHorizontal size={16} aria-hidden />
					Filters{filters.length > 0 && ` (${filters.length})`}
				</button>
			</div>
			{expanded && (
				<div id={filterId} className="grid grid-cols-2 gap-2 @lg:grid-cols-4">
					<ShotSelect
						value={team}
						aria-label="Shooting team"
						onChange={(event) => setTeam(event.target.value)}
					>
						<option value="">Both teams</option>
						<option value="away">{game.away.abbrev}</option>
						<option value="home">{game.home.abbrev}</option>
					</ShotSelect>
					<ShotSelect
						value={selectedPeriod}
						aria-label="Period"
						onChange={(event) => setPeriod(event.target.value)}
					>
						<option value="">All periods</option>
						{periods.map((value) => (
							<option key={value}>{value}</option>
						))}
					</ShotSelect>
					<ShotSelect
						value={selectedType}
						aria-label="Shot type"
						onChange={(event) => setType(event.target.value)}
					>
						<option value="">All types</option>
						{types.map((value) => (
							<option key={value}>{value}</option>
						))}
					</ShotSelect>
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
			<figure className="rounded-xl border p-2 @md:p-3">
				<div className="mb-2 flex flex-wrap-reverse items-center justify-between gap-x-2 gap-y-1 text-xs tabular-nums text-muted-foreground">
					<span>{mapCount}</span>
					<span className="ml-auto">{scope}</span>
				</div>
				<HockeyRink label={label}>
					{/* biome-ignore lint/a11y/noStaticElementInteractions: The shot browser provides keyboard access to every mark, including coincident ones. */}
					<g
						onClick={(event) => {
							const matrix = event.currentTarget.getScreenCTM();
							if (!matrix) return;
							const point = new DOMPoint(
								event.clientX,
								event.clientY,
							).matrixTransform(matrix.inverse());
							const near = nearestShot(points, point.x, point.y, 18 / matrix.a);
							if (near) selectAttempt(near.index);
						}}
					>
						<rect
							x="-101"
							y="-43.5"
							width="202"
							height="87"
							fill="transparent"
						/>
						{points.map(
							(shot) =>
								shot.point &&
								shot.side && (
									<g
										key={shot.play.eventId}
										className="group cursor-pointer"
										style={{ color: `var(--${shot.side})` }}
										transform={`translate(${shot.point.x} ${shot.point.y})`}
									>
										<title>{shotName(game, shot)}</title>
										<g className="scale-[1.35] @md:scale-100">
											<circle r="3" fill="transparent" />
											<circle
												pointerEvents="none"
												r="4.4"
												stroke="currentColor"
												strokeWidth=".55"
												fill="none"
												className={
													shot.index === through
														? ""
														: "opacity-0 group-hover:opacity-100"
												}
											/>
											<Mark outcome={shot.outcome} />
										</g>
									</g>
								),
						)}
					</g>
				</HockeyRink>
				<figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
					{(["away", "home"] as const).map((side) => (
						<span
							key={side}
							className={`flex items-center gap-1 font-semibold ${side === "home" ? "order-1" : ""}`}
							style={{ color: `var(--${side})` }}
						>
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

			<ShotBrowser
				game={game}
				options={options}
				activeIndex={activeIndex}
				allowFullGame={allowFullGame}
				hasShots={shots.length > 0}
				onSelect={selectAttempt}
				revealNext={
					findNextAttempt ? () => findNextAttempt(accepts) : undefined
				}
			/>
			{outcomes.includes("Blocked") && (
				<p className="-mt-3 pb-2 text-xs text-muted-foreground">
					Squares show where shots were blocked, in the shooting team’s color.
				</p>
			)}
		</section>
	);
}
