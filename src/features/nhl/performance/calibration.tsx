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

const ticks = [0, 25, 50, 75, 100];

function Point({ bin }: { bin: CalibrationBin }) {
	const x = percent(bin.predicted);
	const y = percent(1 - bin.observed);
	const low = percent(1 - bin.low);
	const high = percent(1 - bin.high);
	return (
		<g className="stroke-primary" strokeWidth="1.5">
			<line x1={x} y1={low} x2={x} y2={high} />
			{[low, high].map((end) => (
				<rect
					key={end}
					x={x}
					y={end}
					width="8"
					height="1.5"
					transform="translate(-4 -.75)"
					stroke="none"
					className="fill-primary"
				/>
			))}
			<circle
				cx={x}
				cy={y}
				r="4.5"
				className={limited(bin.n) ? "fill-background" : "fill-primary"}
				strokeWidth="2"
			/>
		</g>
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
					<figure className="mx-auto max-w-md pt-3">
						<div className="mb-3 text-xs text-muted-foreground">
							Observed home win rate
						</div>
						<div
							aria-hidden="true"
							className="relative mr-5 mb-8 ml-11 aspect-[4/3] text-muted-foreground"
						>
							<svg className="absolute size-full overflow-visible">
								<title>Observed versus predicted home wins</title>
								{ticks.map((tick) => (
									<g key={tick} className="stroke-border">
										<line x1="0%" x2="100%" y1={`${tick}%`} y2={`${tick}%`} />
										<line x1={`${tick}%`} x2={`${tick}%`} y1="0%" y2="100%" />
									</g>
								))}
								<line
									x1="0%"
									y1="100%"
									x2="100%"
									y2="0%"
									strokeDasharray="5 5"
									stroke="currentColor"
									strokeWidth="1.5"
								/>
								{bins.map((bin) => (
									<Point key={bin.bin} bin={bin} />
								))}
							</svg>
							{ticks.map((tick) => (
								<div key={tick} className="font-mono text-xs">
									<span
										className="absolute top-full mt-2 -translate-x-1/2"
										style={{ left: `${tick}%` }}
									>
										{tick}%
									</span>
									<span
										className="absolute right-full mr-2 translate-y-1/2"
										style={{ bottom: `${tick}%` }}
									>
										{tick}%
									</span>
								</div>
							))}
						</div>
						<div className="mb-4 text-center text-xs text-muted-foreground">
							Predicted home win probability
						</div>
						<figcaption className="text-xs leading-relaxed text-muted-foreground">
							Each dot represents a 10-point probability range. Open dots have
							fewer than 30 games. Vertical lines show 95% Wilson intervals.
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
