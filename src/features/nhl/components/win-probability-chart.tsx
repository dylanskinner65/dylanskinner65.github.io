import type React from "react";
import { useRef } from "react";
import type { Game, GameDetail } from "@/features/nhl/types";
import {
	getCoordinates,
	isResult,
	playClock,
	probabilityLabel,
} from "@/features/nhl/utils/plays";

interface WinProbabilityChartProps {
	gameDetail: GameDetail;
	selectedGame: Game;
	activeIndex: number | null;
	readoutIndex: number | null;
	onHoverPlay: (index: number | null) => void;
	onSelectPlay: (index: number | null) => void;
}

export function WinProbabilityChart({
	gameDetail,
	selectedGame,
	activeIndex,
	readoutIndex,
	onHoverPlay,
	onSelectPlay,
}: WinProbabilityChartProps) {
	const svgRef = useRef<SVGSVGElement>(null);
	const isDraggingRef = useRef(false);

	const coords = getCoordinates(gameDetail.trajectory);

	// A step holds the last known estimate until the next observation.
	const first = coords[0];
	const steps = coords
		.slice(1)
		.map((point) => ` H ${point.x} V ${point.y}`)
		.join("");
	const path = first ? `M ${first.x} ${first.y}${steps}` : "";
	const area = first ? `${path} V 125 H ${first.x} Z` : "";
	const hasCurve =
		coords.length >= 2 &&
		coords.some((c) => c.pt.probabilityState === "snapshot");

	// Find goal events to plot custom nodes on the chart
	const goalEvents = coords.filter(
		(c) =>
			c.pt.event_type === "GOAL" && c.pt.period_type !== "SO" && c.pt.owner,
	);

	// Active highlighted play state (hovered or clicked)
	const activeCoord =
		activeIndex !== null
			? coords.find((point) => point.idx === activeIndex)
			: null;

	// Moving over the feed must not insert or resize content above the hovered row.
	const readout =
		readoutIndex === null ? undefined : gameDetail.trajectory[readoutIndex];

	// Handle chart pointer interactions
	const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
		if (coords.length === 0 || !svgRef.current) return;
		isDraggingRef.current = true;
		e.currentTarget.setPointerCapture(e.pointerId);

		const rect = svgRef.current.getBoundingClientRect();
		const svgWidth = 800;
		const clickX = ((e.clientX - rect.left) / rect.width) * svgWidth;

		if (clickX < first.x) {
			onHoverPlay(null);
			return;
		}
		let nearestIdx = first.idx;
		let minDist = Infinity;
		coords.forEach((coord) => {
			const dist = Math.abs(coord.x - clickX);
			if (dist < minDist) {
				minDist = dist;
				nearestIdx = coord.idx;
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

		if (clickX < first.x) {
			onHoverPlay(null);
			return;
		}
		let nearestIdx = first.idx;
		let minDist = Infinity;
		coords.forEach((coord) => {
			const dist = Math.abs(coord.x - clickX);
			if (dist < minDist) {
				minDist = dist;
				nearestIdx = coord.idx;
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
		<div className="relative border-t py-4">
			<h2 className="mb-2 font-serif text-xl italic tracking-tight sm:text-2xl">
				Win probability
			</h2>
			{hasCurve && (
				<p className="text-xs text-muted-foreground mb-2">
					{selectedGame.home.abbrev} win chance by play. Dots mark goals.
					Estimates can span multiple plays.{" "}
					{coords.some((c) => c.pt.alignment === "event_count") &&
						"Play timing is approximate where only a play count was recorded."}
				</p>
			)}

			{hasCurve ? (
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
													OT
												</text>
											</>
										)}
									</>
								);
							})()}

							<path
								d={area}
								fill="var(--home)"
								fillOpacity="0.15"
								clipPath="url(#top-clip)"
							/>
							<path
								d={area}
								fill="var(--away)"
								fillOpacity="0.15"
								clipPath="url(#bottom-clip)"
							/>
							<path
								d={path}
								fill="none"
								stroke="var(--home)"
								strokeWidth="2"
								clipPath="url(#top-clip)"
							/>
							<path
								d={path}
								fill="none"
								stroke="var(--away)"
								strokeWidth="2"
								clipPath="url(#bottom-clip)"
							/>
							{goalEvents.map((goal) => {
								const scorerColor =
									goal.pt.owner === "home" ? "var(--home)" : "var(--away)";
								return (
									<g key={`goal-${goal.idx}`}>
										{/* biome-ignore lint/a11y/useSemanticElements: circle is a valid interactive SVG sub-element */}
										<circle
											cx={goal.x}
											cy={230}
											r="6"
											fill={scorerColor}
											className="stroke-card stroke-2 cursor-pointer focus-visible:stroke-ring"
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
											cy={230}
											r="12"
											fill={scorerColor}
											fillOpacity={0.2}
											className="pointer-events-none"
										/>
									</g>
								);
							})}
							{activeCoord && (
								<g>
									<line
										x1={activeCoord.x}
										y1="20"
										x2={activeCoord.x}
										y2="230"
										stroke="var(--primary)"
										strokeDasharray="3"
									/>
									<circle
										cx={activeCoord.x}
										cy={activeCoord.y}
										r="7"
										fill="var(--card)"
										stroke="var(--primary)"
										strokeWidth="3"
									/>
								</g>
							)}
						</svg>
					</div>
					{readout && (
						<div className="mt-2 space-y-1 border-t pt-3 text-sm">
							<div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted-foreground">
								<span>
									{playClock(readout)} ·{" "}
									{isResult(readout) ? "Final" : probabilityLabel(readout)}
								</span>
								<span className="tabular-nums">
									{selectedGame.away.abbrev} {readout.away_score} –{" "}
									{selectedGame.home.abbrev} {readout.home_score}
								</span>
							</div>
							<p>{readout.description}</p>
						</div>
					)}
				</>
			) : (
				<p className="text-sm text-muted-foreground">
					There are too few in-game estimates to draw a curve.
				</p>
			)}
		</div>
	);
}
