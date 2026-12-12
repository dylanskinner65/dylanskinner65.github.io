import { Button } from "@/components/ui/button";
import type { Game, PlayEvent } from "@/features/nhl/types";
import {
	isResult,
	periodLabel,
	playClock,
	probabilityLabel,
} from "@/features/nhl/utils/plays";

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
				<h2 className="font-serif text-xl italic tracking-tight sm:text-2xl">
					Plays
				</h2>
				<div className="flex items-center gap-1">
					<Button variant="link" size="xs" onClick={() => onExpandAll()}>
						Expand all
					</Button>
					<span className="text-muted-foreground">|</span>
					<Button variant="link" size="xs" onClick={() => onCollapseAll()}>
						Collapse all
					</Button>
				</div>
			</div>

			<div className="max-h-80 overflow-y-auto border-y lg:max-h-[480px]">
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
								<div key={p}>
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
										className="flex justify-between items-center p-2 bg-background border-b cursor-pointer hover:bg-muted sticky top-0 z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring text-sm"
									>
										<div className="flex items-center gap-2 font-bold text-xs md:text-sm text-foreground">
											{p <= 3 ? `Period ${p}` : periodLabel(pEvents[0].event)}{" "}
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
										<div className="divide-y">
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
														className={`w-full p-2 text-left flex items-start justify-between gap-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
															isSelected
																? "bg-accent text-accent-foreground"
																: "hover:bg-muted"
														}`}
													>
														<div className="space-y-1 md:space-y-1.5 min-w-0 flex-1">
															<div className="flex items-center gap-2">
																<span className="text-xs text-muted-foreground font-bold">
																	{playClock(event)}
																</span>

																{event.event_type === "GOAL" && (
																	<span className="text-xs font-semibold">
																		Goal
																	</span>
																)}
																{event.event_type === "PENALTY" && (
																	<span className="text-xs font-semibold">
																		Penalty
																	</span>
																)}
															</div>

															<p className="text-sm leading-relaxed">
																{event.description}
															</p>
														</div>

														{(() => {
															if (isResult(event))
																return (
																	<span className="text-xs text-muted-foreground">
																		Final
																	</span>
																);
															const prob = event.home_win_prob;
															if (prob === null)
																return (
																	<span className="text-xs text-muted-foreground">
																		Unavailable
																	</span>
																);
															const isHomeFavored = prob >= 0.5;
															const displayProb = isHomeFavored
																? prob
																: 1 - prob;
															const displayTeamAbbrev = isHomeFavored
																? selectedGame.home.abbrev
																: selectedGame.away.abbrev;
															return (
																<div className="max-w-24 text-right space-y-0.5 md:space-y-1 font-bold pl-2">
																	<span className="text-xs text-muted-foreground">
																		{displayTeamAbbrev}
																		<br />
																		{probabilityLabel(event)}
																	</span>
																	<p
																		className="font-mono text-sm"
																		style={{
																			color: isHomeFavored
																				? "var(--home)"
																				: "var(--away)",
																		}}
																	>
																		{(displayProb * 100).toFixed(1)}%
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
