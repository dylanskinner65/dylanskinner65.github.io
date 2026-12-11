import type React from "react";
import { Button } from "@/components/ui/button";
import type { Game, PlayEvent } from "@/features/nhl/types";
import { getTeamColor, teamInkVars } from "@/features/nhl/utils/teams";

interface PlayFeedProps {
	trajectory: PlayEvent[];
	selectedGame: Game;
	activeIndex: number | null;
	clickedIndex: number | null;
	expandedPeriods: Record<number, boolean>;
	onTogglePeriod: (period: number) => void;
	onExpandAll: () => void;
	onCollapseAll: () => void;
	onHoverPlay: (index: number | null) => void;
	onSelectPlay: (index: number | null) => void;
}

export function PlayFeed({
	trajectory,
	selectedGame,
	activeIndex,
	clickedIndex,
	expandedPeriods,
	onTogglePeriod,
	onExpandAll,
	onCollapseAll,
	onHoverPlay,
	onSelectPlay,
}: PlayFeedProps) {
	return (
		<div className="space-y-3">
			<div className="flex justify-between items-center">
				<h3 className="font-serif text-lg italic">Play-by-Play Scroller Log</h3>
				<div className="flex items-center gap-1">
					<Button variant="link" size="xs" onClick={() => onExpandAll()}>
						Expand All
					</Button>
					<span className="text-muted-foreground">|</span>
					<Button variant="link" size="xs" onClick={() => onCollapseAll()}>
						Collapse All
					</Button>
				</div>
			</div>

			<div className="max-h-[280px] md:max-h-[350px] overflow-y-auto border border-foreground/5 rounded-2xl p-2 md:p-3 space-y-4 bg-foreground/[0.01] scrollbar-thin">
				{(() => {
					// Group events by period chronologically
					const periods: Record<
						number,
						{ event: PlayEvent; realIdx: number }[]
					> = {};
					trajectory.forEach((event, idx) => {
						const p = event.period;
						if (!periods[p]) periods[p] = [];
						periods[p].push({ event, realIdx: idx });
					});

					return Object.keys(periods)
						.sort()
						.map((pStr) => {
							const p = Number(pStr);
							const pEvents = periods[p];

							return (
								<div key={p} className="space-y-2">
									{/* Period Sticky Header */}
									{/* biome-ignore lint/a11y/useSemanticElements: div acts as an accordion header */}
									<div
										onClick={() => onTogglePeriod(p)}
										onKeyDown={(e) => {
											if (e.key === "Enter" || e.key === " ") {
												onTogglePeriod(p);
											}
										}}
										tabIndex={0}
										role="button"
										className="flex justify-between items-center p-2.5 md:p-3 rounded-xl bg-background border border-foreground/10 cursor-pointer hover:bg-foreground/[0.03] select-none transition-all sticky top-0 z-10  outline-none text-xs md:text-sm"
									>
										<div className="flex items-center gap-2 font-bold text-xs md:text-sm text-foreground">
											<span className="h-2 w-2 rounded-full bg-primary shrink-0"></span>
											{p <= 3 ? `Period ${p}` : p === 4 ? "OT" : `${p - 3}OT`}{" "}
											<span className="text-muted-foreground text-xs font-normal">
												({pEvents.length} events)
											</span>
										</div>
										<svg
											xmlns="http://www.w3.org/2000/svg"
											width="14"
											height="14"
											viewBox="0 0 24 24"
											fill="none"
											stroke="currentColor"
											strokeWidth="3"
											className={`text-primary transition-all ${expandedPeriods[p] !== false ? "rotate-180" : ""}`}
											role="img"
											aria-label="Toggle Period Section"
										>
											<title>Toggle Section</title>
											<path d="m6 9 6 6 6-6" />
										</svg>
									</div>

									{/* Collapsible event list inside period */}
									{expandedPeriods[p] !== false && (
										<div className="space-y-2 mt-2">
											{pEvents.map(({ event, realIdx }) => {
												const isSelected = activeIndex === realIdx;

												return (
													<button
														type="button"
														key={realIdx}
														onMouseEnter={() => onHoverPlay(realIdx)}
														onMouseLeave={() => onHoverPlay(null)}
														onClick={() =>
															onSelectPlay(
																realIdx === clickedIndex ? null : realIdx,
															)
														}
														className={`w-full p-2.5 md:p-3.5 rounded-xl border text-left flex items-start justify-between gap-3 md:gap-4 transition-all duration-200 select-none ${
															isSelected
																? "bg-primary/15 border-primary/40 scale-[0.995]"
																: "bg-background/40 border-foreground/5 hover:bg-foreground/[0.02]"
														}`}
													>
														<div className="space-y-1 md:space-y-1.5 min-w-0 flex-1">
															<div className="flex items-center gap-2">
																<span className="text-xs text-muted-foreground font-bold">
																	{event.period <= 3
																		? `P${event.period}`
																		: event.period === 4
																			? "OT"
																			: `${event.period - 3}OT`}{" "}
																	•{" "}
																	{Math.floor(
																		((3600 - event.seconds_remaining) % 1200) /
																			60,
																	)}
																	:
																	{String(
																		Math.floor(
																			(3600 - event.seconds_remaining) % 60,
																		),
																	).padStart(2, "0")}
																</span>

																{event.event_type === "GOAL" && (
																	<span className="px-2 py-0.5 rounded bg-success/10 text-success text-xs font-semibold">
																		Goal
																	</span>
																)}
																{event.event_type === "PENALTY" && (
																	<span className="px-2 py-0.5 rounded bg-destructive/10 text-destructive text-xs font-semibold">
																		Penalty
																	</span>
																)}
															</div>

															<p className="text-xs md:text-sm font-semibold leading-relaxed opacity-90 truncate md:whitespace-normal">
																"{event.description}"
															</p>
														</div>

														{(() => {
															const prob = event.home_win_prob;
															const isHomeFavored = prob >= 0.5;
															const displayProb = isHomeFavored
																? prob
																: 1 - prob;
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
																<div className="shrink-0 text-right space-y-0.5 md:space-y-1 font-bold pl-2">
																	<span className="text-xs text-muted-foreground">
																		{displayTeamAbbrev}
																	</span>
																	<p
																		className="text-sm md:text-base font-semibold text-(color:--team-ink) dark:text-(color:--team-ink-dark)"
																		style={
																			teamInkVars(
																				displayTeamColor,
																			) as React.CSSProperties
																		}
																	>
																		{Math.round(displayProb * 100)}%
																	</p>
																</div>
															);
														})()}
													</button>
												);
											})}
										</div>
									)}
								</div>
							);
						});
				})()}
			</div>
		</div>
	);
}
