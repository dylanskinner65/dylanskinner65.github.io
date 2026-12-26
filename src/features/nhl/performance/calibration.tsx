import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	type CalibrationBin,
	limited,
	percent,
} from "@/features/nhl/performance/results";
import { Grid, Ticks } from "@/registry/visualization/axis";
import { pencil, primary } from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";
import { Interval } from "@/registry/visualization/interval";
import { Legend } from "@/registry/visualization/legend";
import { plotFrame } from "@/registry/visualization/scale";

const ticks = [0, 0.25, 0.5, 0.75, 1];
const whole = (rate: number) => `${100 * rate}%`;

function CalibrationPlot({ bins }: { bins: CalibrationBin[] }) {
	const inside = bins.filter(
		(bin) => bin.low <= bin.predicted && bin.predicted <= bin.high,
	).length;
	return (
		<Canvas max={448}>
			{(width) => {
				const margin = { top: 8, right: 20, bottom: 52, left: 44 };
				const frame = plotFrame({
					width,
					// The data area keeps a 4:3 shape.
					height: (width - 64) * 0.75 + 60,
					margin,
					x: [0, 1],
					y: [0, 1],
				});
				const { x, y } = frame;
				return (
					<Drawing
						width={width}
						height={frame.height}
						label={`Observed home win rate against predicted probability in ${bins.length} ${bins.length === 1 ? "range" : "ranges"}. The prediction falls inside the 95% interval in ${inside}. The values are in the calibration data table.`}
					>
						<Grid frame={frame} x={ticks} y={ticks} />
						<path
							d={`M${x(0)} ${y(0)}L${x(1)} ${y(1)}`}
							stroke={pencil}
							strokeWidth={1.5}
							strokeDasharray="5 5"
						/>
						<Ticks
							frame={frame}
							x={ticks}
							y={ticks}
							formatX={whole}
							formatY={whole}
							mono
						/>
						<Label
							x={(frame.left + frame.right) / 2}
							y={frame.height - 8}
							size={12}
							weight={400}
							color={pencil}
						>
							Predicted home win probability
						</Label>
						{bins.map((bin) => (
							<Interval
								key={bin.bin}
								axis="y"
								at={x(bin.predicted)}
								low={y(bin.low)}
								high={y(bin.high)}
								value={y(bin.observed)}
								color={primary}
								mark={limited(bin.n) ? "ring" : "dot"}
							/>
						))}
					</Drawing>
				);
			}}
		</Canvas>
	);
}

export function Calibration({
	bins,
	sampleLabel,
}: {
	bins: CalibrationBin[];
	sampleLabel?: string;
}) {
	return (
		<section className="min-w-0 space-y-2">
			{!sampleLabel && <h2 className="text-2xl italic">Calibration</h2>}
			<p className="max-w-[64ch] text-sm leading-relaxed">
				How often did the home team win at each predicted probability? On the
				dashed line, the forecast matches the win rate.
			</p>
			{bins.length ? (
				<>
					<figure className="@container mx-auto max-w-md pt-1">
						<Legend
							items={[
								[primary, "30 or more games", "dot"],
								[primary, "Under 30", "ring"],
								[pencil, "Forecast matches win rate", "dash"],
							]}
						/>
						<div className="mt-2 mb-1 text-xs text-muted-foreground">
							Observed home win rate
						</div>
						<CalibrationPlot bins={bins} />
						<figcaption className="mt-3 text-xs leading-relaxed text-muted-foreground">
							Each dot represents a 10-point probability range. Vertical lines
							show 95% Wilson intervals.
						</figcaption>
					</figure>
					<details>
						<summary className="cursor-pointer py-2 text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-ring">
							Calibration data
						</summary>
						<Table
							aria-label={`${sampleLabel ?? "Calibration"} by predicted home win probability`}
						>
							<TableHeader>
								<TableRow className="*:px-1 *:text-right *:text-xs *:font-normal *:text-muted-foreground">
									<TableHead>Range</TableHead>
									<TableHead>Games</TableHead>
									<TableHead>Predicted</TableHead>
									<TableHead>Observed</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{bins.map((bin) => (
									<TableRow
										key={bin.bin}
										className="*:px-1 *:text-right *:font-mono *:text-xs"
									>
										<TableHead scope="row" className="font-normal">
											{bin.bin * 10}–{(bin.bin + 1) * 10}%
										</TableHead>
										<TableCell>
											{bin.n}
											{limited(bin.n) && (
												<span className="block font-sans text-muted-foreground">
													Limited
												</span>
											)}
										</TableCell>
										<TableCell>{percent(bin.predicted)}</TableCell>
										<TableCell>
											{percent(bin.observed)}
											<span className="block text-muted-foreground">
												<span className="sr-only">95% Wilson interval </span>
												{percent(bin.low)}–{percent(bin.high)}
											</span>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</details>
				</>
			) : (
				<p className="text-sm text-muted-foreground">
					No calibration data for this selection.
				</p>
			)}
		</section>
	);
}
