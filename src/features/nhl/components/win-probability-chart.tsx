import { Clock } from "lucide-react";
import type React from "react";
import { useRef } from "react";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@/components/ui/empty";
import type { Game, GameDetail } from "@/features/nhl/types";
import { getCoordinates } from "@/features/nhl/utils/plays";
import {
	getGoalScorerColor,
	getTeamColor,
	teamInkVars,
} from "@/features/nhl/utils/teams";

interface WinProbabilityChartProps {
	gameDetail: GameDetail;
	selectedGame: Game;
	activeIndex: number | null;
	onHoverPlay: (index: number | null) => void;
	onSelectPlay: (index: number | null) => void;
}

export function WinProbabilityChart({
	gameDetail,
	selectedGame,
	activeIndex,
	onHoverPlay,
	onSelectPlay,
}: WinProbabilityChartProps) {
	const svgRef = useRef<SVGSVGElement>(null);
	const isDraggingRef = useRef(false);

	const coords = getCoordinates(gameDetail.trajectory);

	// Build SVG Path string
	const getPathD = () => {
		if (coords.length === 0) return "";
		let d = `M ${coords[0].x} ${coords[0].y}`;
		for (let i = 1; i < coords.length; i++) {
			d += ` L ${coords[i].x} ${coords[i].y}`;
		}
		return d;
	};

	// Build SVG Area path from 50% line (y = 125) to curve
	const getArea50D = () => {
		if (coords.length === 0) return "";
		const baselineY = 125;
		let d = `M ${coords[0].x} ${baselineY}`;
		for (let i = 0; i < coords.length; i++) {
			d += ` L ${coords[i].x} ${coords[i].y}`;
		}
		d += ` L ${coords[coords.length - 1].x} ${baselineY} Z`;
		return d;
	};

	// Find goal events to plot custom nodes on the chart
	const goalEvents = coords.filter((c) => c.pt.event_type === "GOAL");

	// Active highlighted play state (hovered or clicked)
	const activeCoord = activeIndex !== null ? coords[activeIndex] : null;

	// Handle chart pointer interactions
	const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
		if (coords.length === 0 || !svgRef.current) return;
		isDraggingRef.current = true;
		e.currentTarget.setPointerCapture(e.pointerId);

		const rect = svgRef.current.getBoundingClientRect();
		const svgWidth = 800;
		const clickX = ((e.clientX - rect.left) / rect.width) * svgWidth;

		let nearestIdx = 0;
		let minDist = Infinity;
		coords.forEach((coord, i) => {
			const dist = Math.abs(coord.x - clickX);
			if (dist < minDist) {
				minDist = dist;
				nearestIdx = i;
			}
		});

		onSelectPlay(nearestIdx);
		onHoverPlay(nearestIdx);
	};

	const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
		if (coords.length === 0 || !svgRef.current) return;

		const rect = svgRef.current.getBoundingClientRect();
		const svgWidth = 800;
		const clickX = ((e.clientX - rect.left) / rect.width) * svgWidth;

		let nearestIdx = 0;
		let minDist = Infinity;
		coords.forEach((coord, i) => {
			const dist = Math.abs(coord.x - clickX);
			if (dist < minDist) {
				minDist = dist;
				nearestIdx = i;
			}
		});

		onHoverPlay(nearestIdx);
		if (isDraggingRef.current) {
			onSelectPlay(nearestIdx);
		}
	};

	const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
		isDraggingRef.current = false;
		e.currentTarget.releasePointerCapture(e.pointerId);
		onHoverPlay(null);
	};

	const handlePointerLeave = () => {
		if (!isDraggingRef.current) {
			onHoverPlay(null);
		}
	};

	return (
		<div className="bg-foreground/[0.01] border border-foreground/5 rounded-2xl p-4 md:p-6 relative">
			<h3 className="mb-4 font-serif text-lg italic">Win Probability</h3>

			{gameDetail.trajectory.length >= 2 ? (
				<>
					{/* Custom Responsive SVG Chart with Pointer Events */}
					<div className="w-full relative">
						<svg
							ref={svgRef}
							onPointerDown={handlePointerDown}
							onPointerMove={handlePointerMove}
							onPointerUp={handlePointerUp}
							onPointerCancel={handlePointerUp}
							onPointerLeave={handlePointerLeave}
							viewBox="0 0 800 250"
							className="w-full h-auto cursor-crosshair select-none outline-none touch-none"
							role="img"
							aria-label="NHL Win Probability Trajectory Chart"
						>
							<title>NHL Win Probability Trajectory Chart</title>
							{/* SVG Definitions for Clip Paths */}
							<defs>
								{/* Clips to divide above/below 50% line (y = 125) */}
								<clipPath id="top-clip">
									<rect x="0" y="0" width="800" height="125" />
								</clipPath>
								<clipPath id="bottom-clip">
									<rect x="0" y="125" width="800" height="125" />
								</clipPath>
							</defs>

							{/* Y-Axis Grid Lines & Markers */}
							<line
								x1="20"
								y1="20"
								x2="780"
								y2="20"
								stroke="currentColor"
								strokeOpacity="0.05"
								strokeDasharray="4"
							/>
							<text
								x="12"
								y="24"
								className="fill-muted-foreground font-bold text-xs"
							>
								100%
							</text>

							<line
								x1="20"
								y1="125"
								x2="780"
								y2="125"
								stroke="currentColor"
								strokeOpacity="0.15"
								strokeDasharray="2"
							/>
							<text
								x="12"
								y="129"
								className="fill-muted-foreground font-semibold text-xs"
							>
								50%
							</text>

							<line
								x1="20"
								y1="230"
								x2="780"
								y2="230"
								stroke="currentColor"
								strokeOpacity="0.05"
								strokeDasharray="4"
							/>
							<text
								x="12"
								y="234"
								className="fill-muted-foreground font-bold text-xs"
							>
								0%
							</text>

							{/* Dynamic Period Grid Dividers */}
							{(() => {
								const tMax = gameDetail?.trajectory?.length
									? Math.max(
											3600,
											gameDetail.trajectory[gameDetail.trajectory.length - 1]
												.seconds_elapsed,
										)
									: 3600;

								const xP1 = (1200 / tMax) * 760 + 20;
								const xP2 = (2400 / tMax) * 760 + 20;
								const xP3 = (3600 / tMax) * 760 + 20;

								// Only show the OT divider and label if the OT section has grown wide enough (>= 55px) to not cause label overlap
								const showOTDivider = tMax > 3600 && 780 - xP3 >= 55;

								return (
									<>
										{/* End of Period 1 Divider */}
										<line
											x1={xP1}
											y1="20"
											x2={xP1}
											y2="230"
											stroke="currentColor"
											strokeOpacity="0.15"
											strokeDasharray="4"
										/>
										<text
											x={xP1 + 5}
											y="32"
											className="fill-muted-foreground font-bold text-xs select-none"
										>
											END P1
										</text>

										{/* End of Period 2 Divider */}
										<line
											x1={xP2}
											y1="20"
											x2={xP2}
											y2="230"
											stroke="currentColor"
											strokeOpacity="0.15"
											strokeDasharray="4"
										/>
										<text
											x={xP2 + 5}
											y="32"
											className="fill-muted-foreground font-bold text-xs select-none"
										>
											END P2
										</text>

										{/* End of Period 3 Divider */}
										<line
											x1={xP3}
											y1="20"
											x2={xP3}
											y2="230"
											stroke="currentColor"
											strokeOpacity="0.15"
											strokeDasharray="4"
										/>
										<text
											x={xP3 - 48} // Always draw to the left of the line to prevent any overlap
											y="32"
											className="fill-muted-foreground font-bold text-xs select-none"
										>
											END P3
										</text>

										{/* End of Overtime Divider (Only if OT has sufficient width) */}
										{showOTDivider && (
											<>
												<line
													x1="780"
													y1="20"
													x2="780"
													y2="230"
													stroke="currentColor"
													strokeOpacity="0.15"
													strokeDasharray="4"
												/>
												<text
													x="740"
													y="32"
													className="fill-muted-foreground font-bold text-xs select-none"
												>
													END OT
												</text>
											</>
										)}
									</>
								);
							})()}

							{/* Home Area Fill (Top Half - y < 125) using solid home team color */}
							{coords.length > 0 &&
								(() => {
									const homeColor = getTeamColor(
										selectedGame.home.name,
										selectedGame.home.abbrev,
									);
									return (
										<path
											d={getArea50D()}
											fill={homeColor}
											fillOpacity="0.5"
											clipPath="url(#top-clip)"
											className="transition-all duration-300"
										/>
									);
								})()}

							{/* Away Area Fill (Bottom Half - y > 125) using solid away team color */}
							{coords.length > 0 &&
								(() => {
									const awayColor = getTeamColor(
										selectedGame.away.name,
										selectedGame.away.abbrev,
									);
									return (
										<path
											d={getArea50D()}
											fill={awayColor}
											fillOpacity="0.5"
											clipPath="url(#bottom-clip)"
											className="transition-all duration-300"
										/>
									);
								})()}

							{/* The Win Probability Line Curve (Single Solid White Line, matching the original black line style) */}
							{coords.length > 0 && (
								<path
									d={getPathD()}
									fill="none"
									stroke="currentColor"
									strokeWidth="3"
									className="text-foreground transition-all duration-300"
								/>
							)}

							{/* Goal Milestones Markers with Team Color styling */}
							{(() => {
								const homeColor = getTeamColor(
									selectedGame.home.name,
									selectedGame.home.abbrev,
								);
								const awayColor = getTeamColor(
									selectedGame.away.name,
									selectedGame.away.abbrev,
								);

								return goalEvents.map((goal) => {
									const scorerColor = getGoalScorerColor(
										goal.idx,
										coords,
										homeColor,
										awayColor,
									);
									return (
										<g key={`goal-${goal.idx}`}>
											{/* biome-ignore lint/a11y/useSemanticElements: circle is a valid interactive SVG sub-element */}
											<circle
												cx={goal.x}
												cy={goal.y}
												r="6"
												fill={scorerColor}
												className="stroke-background stroke-2 hover:scale-125 cursor-pointer transition-all outline-none"
												role="button"
												tabIndex={0}
												onClick={(e) => {
													e.stopPropagation();
													onSelectPlay(goal.idx);
												}}
												onKeyDown={(e) => {
													if (e.key === "Enter" || e.key === " ") {
														e.stopPropagation();
														onSelectPlay(goal.idx);
													}
												}}
												aria-label={`Goal scored at ${Math.round(goal.pt.seconds_elapsed / 60)} minutes`}
											/>
											<circle
												cx={goal.x}
												cy={goal.y}
												r="12"
												fill={scorerColor}
												fillOpacity={0.2}
												className="pointer-events-none"
											/>
										</g>
									);
								});
							})()}

							{/* Scrubber tracker lines & glowing cursor focus circle */}
							{activeCoord &&
								(() => {
									const homeColor = getTeamColor(
										selectedGame.home.name,
										selectedGame.home.abbrev,
									);
									const awayColor = getTeamColor(
										selectedGame.away.name,
										selectedGame.away.abbrev,
									);
									const activeProb = activeCoord.pt.home_win_prob;
									const activeColor = activeProb >= 0.5 ? homeColor : awayColor;

									return (
										<g>
											{/* Vertical Tracker Line */}
											<line
												x1={activeCoord.x}
												y1="20"
												x2={activeCoord.x}
												y2="230"
												stroke="currentColor"
												strokeOpacity="0.2"
												strokeDasharray="2"
											/>
											{/* Glowing Scrubber Core Pin with dynamic team coloring */}
											<circle
												cx={activeCoord.x}
												cy={activeCoord.y}
												r="7"
												fill="var(--background)"
												stroke={activeColor}
												strokeWidth="3"
											/>
										</g>
									);
								})()}
						</svg>
					</div>

					{/* Dynamic Glassmorphic Floating Tooltip Card */}
					{activeCoord && (
						<div className="animate-in fade-in zoom-in-95 mt-4 p-3 md:p-4 rounded-xl bg-foreground/[0.02] border border-foreground/10 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs md:text-sm">
							<div className="space-y-1 select-none">
								<div className="flex items-center gap-2">
									<span className="px-2 py-0.5 rounded bg-primary/15 text-primary font-semibold text-xs">
										{activeCoord.pt.period <= 3
											? `P${activeCoord.pt.period}`
											: activeCoord.pt.period === 4
												? "OT"
												: `${activeCoord.pt.period - 3}OT`}{" "}
										-{" "}
										{Math.floor(
											((3600 - activeCoord.pt.seconds_remaining) % 1200) / 60,
										)}
										:
										{String(
											Math.floor(
												(3600 - activeCoord.pt.seconds_remaining) % 60,
											),
										).padStart(2, "0")}
									</span>
									<span className="text-xs md:text-sm font-semibold">
										Score: {activeCoord.pt.home_score} -{" "}
										{activeCoord.pt.away_score}
									</span>
								</div>
								<p className="text-xs md:text-sm opacity-80 leading-relaxed font-semibold">
									"{activeCoord.pt.description}"
								</p>
							</div>

							{(() => {
								const prob = activeCoord.pt.home_win_prob;
								const isHomeFavored = prob >= 0.5;
								const displayProb = isHomeFavored ? prob : 1 - prob;
								const displayTeamAbbrev = isHomeFavored
									? selectedGame.home.abbrev
									: selectedGame.away.abbrev;
								const displayTeamColor = isHomeFavored
									? getTeamColor(
											selectedGame.home.name,
											selectedGame.home.abbrev,
										)
									: getTeamColor(
											selectedGame.away.name,
											selectedGame.away.abbrev,
										);

								return (
									<div className="shrink-0 flex items-center gap-3 bg-background/40 border border-foreground/5 p-1.5 px-3 md:p-2 md:px-4 rounded-lg">
										<span className="text-xs text-muted-foreground font-bold">
											{displayTeamAbbrev} chance to win:
										</span>
										<span
											className="text-lg md:text-xl font-semibold text-(color:--team-ink) dark:text-(color:--team-ink-dark)"
											style={
												teamInkVars(displayTeamColor) as React.CSSProperties
											}
										>
											{Math.round(displayProb * 100)}%
										</span>
									</div>
								);
							})()}
						</div>
					)}
				</>
			) : (
				<Empty className="my-4 border">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<Clock className="animate-pulse text-primary" />
						</EmptyMedia>
						<EmptyTitle>
							No real-time play-by-play events recorded yet.
						</EmptyTitle>
						<EmptyDescription>
							Live tracking and win probability curves will begin once the game
							is underway.
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
			)}
		</div>
	);
}
