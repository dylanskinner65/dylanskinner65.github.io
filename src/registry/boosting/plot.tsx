import { lastRound, observed } from "@/registry/boosting/model";
import { useBoosting } from "@/registry/boosting/session";
import {
	Canvas,
	Drawing,
	ink,
	Label,
	pencil,
	rose,
	rule,
} from "@/registry/tree/drawing";

export const primary = "var(--primary)";
const paper = "var(--background)";
type Series = { values: number[]; color: string; dashed?: boolean };
export const fmt = (v: number, digits = 2) =>
	v.toFixed(digits).replace("-", "−");

export function FitPlot({
	series,
	mode,
}: {
	series: Series[];
	mode?: "gaps" | { residuals: number[] } | "sum";
}) {
	const { point, update } = useBoosting();
	const residuals = typeof mode === "object";
	const values = residuals ? mode.residuals : observed;
	const label = `Point ${point + 1}, ${residuals ? "residual" : "observed"} ${fmt(values[point])}, ${series.map((s) => `${s.dashed ? "dashed" : "solid"} line ${fmt(s.values[point])}`).join(", ")}`;
	return (
		<Canvas>
			{(width) => {
				const narrow = width < 460;
				const height = mode ? (narrow ? 248 : 280) : narrow ? 199 : 216;
				const left = 28,
					right = width - 9,
					bottom = height - 30;
				const step = (right - left) / values.length;
				const x = (i: number) => left + (i + 0.5) * step;
				const y = (v: number) =>
					bottom - ((bottom - 14) * (v + (residuals ? 5 : 0))) / 10;
				return (
					<div className="relative rounded-sm focus-within:outline-2 focus-within:outline-ring">
						<svg
							aria-hidden="true"
							width={width}
							height={height}
							className="block"
						>
							{(residuals ? [-4, -2, 0, 2, 4] : [0, 2, 4, 6, 8, 10]).map(
								(v) => (
									<g key={v}>
										<path
											d={`M${left} ${y(v)}H${right}`}
											stroke={v === 0 ? pencil : rule}
											strokeOpacity={v === 0 ? 0.55 : 1}
											strokeDasharray={v === 0 ? undefined : "3 4"}
										/>
										<Label
											color={pencil}
											x={left - 8}
											y={y(v)}
											size={12}
											anchor="end"
										>
											{fmt(v, 0)}
										</Label>
									</g>
								),
							)}
							<rect
								x={x(point) - step * 0.45}
								y={14}
								width={step * 0.9}
								height={bottom - 14}
								rx={4}
								fill={primary}
								opacity=".09"
							/>
							{[0, 4, 8, 12, 17]
								.filter((i) => Math.abs(i - point) * step > 23)
								.map((i) => (
									<Label
										key={i}
										x={x(i)}
										y={height - 13}
										size={12}
										color={pencil}
									>
										{i + 1}
									</Label>
								))}
							<Label
								x={x(point)}
								y={height - 13}
								size={12}
								weight={600}
								color={primary}
							>
								{point + 1}
							</Label>
							{(mode === "gaps" || residuals) &&
								values.map((v, i) => (
									<path
										key={x(i)}
										d={`M${x(i)} ${y(v)}V${y(residuals ? 0 : series[0].values[i])}`}
										stroke={rose}
										strokeWidth={i === point ? 3 : 1.6}
									/>
								))}
							{series.map((s) => (
								<path
									key={s.color}
									fill="none"
									stroke={s.color}
									strokeLinejoin="round"
									strokeWidth={s.dashed ? 2 : 2.8}
									strokeDasharray={s.dashed ? "5 4" : undefined}
									d={
										`M${left} ${y(s.values[0])}` +
										s.values
											.map((v, i) => `V${y(v)}H${x(i) + step / 2}`)
											.join("")
									}
								/>
							))}
							{values.map((v, i) => (
								<circle
									key={x(i)}
									cx={x(i)}
									cy={y(v)}
									r={narrow ? 3.9 : 5}
									fill={residuals ? rose : ink}
									stroke={paper}
									strokeWidth={1.3}
								/>
							))}
							<circle
								cx={x(point)}
								cy={y(values[point])}
								r={narrow ? 6.4 : 8}
								stroke={residuals ? rose : ink}
								strokeWidth={1.5}
								fill="none"
							/>
						</svg>
						{/* Match the native thumb width to one observation so each dot sits at a stop. */}
						<input
							type="range"
							aria-label="Inspect an observation"
							aria-valuetext={label}
							min={1}
							max={values.length}
							value={point + 1}
							onChange={(e) =>
								update({ point: e.currentTarget.valueAsNumber - 1 })
							}
							style={{ left, width: right - left }}
							className="absolute inset-y-0 m-0 h-full touch-pan-y cursor-crosshair appearance-none opacity-0 [&::-webkit-slider-thumb]:w-1/18 [&::-webkit-slider-thumb]:appearance-none [&::-moz-range-thumb]:w-1/18"
						/>
					</div>
				);
			}}
		</Canvas>
	);
}

export function ErrorPlot({ series }: { series: Series[] }) {
	const { round } = useBoosting();
	return (
		<Canvas>
			{(width) => {
				const x = (i: number) => 28 + ((width - 38) * i) / lastRound;
				const y = (v: number) => 82 - v * 10;
				return (
					<Drawing
						width={width}
						height={105}
						label={`Training mean squared error by round. ${series.map((s) => `${s.dashed ? "Dashed" : "Solid"} line from ${fmt(s.values[0])} to ${fmt(s.values[lastRound], 3)} at round ${lastRound}`).join(". ")}`}
					>
						{[0, 3, 6].map((v) => (
							<g key={v}>
								<path d={`M28 ${y(v)}H${width - 10}`} stroke={rule} />
								<Label size={12} color={pencil} x={21} y={y(v)} anchor="end">
									{v}
								</Label>
							</g>
						))}
						{[0, 5, 10, 15, 20].map((i) => (
							<Label key={i} size={12} color={pencil} x={x(i)} y={96}>
								{i}
							</Label>
						))}
						<path
							d={`M${x(round)} 5V82`}
							stroke={pencil}
							strokeDasharray="3 3"
						/>
						{series.map((s) => (
							<g key={s.color}>
								<polyline
									fill="none"
									stroke={s.color}
									strokeWidth={2.4}
									strokeDasharray={s.dashed ? "5 3" : undefined}
									strokeLinejoin="round"
									points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
								/>
								<circle
									cx={x(round)}
									cy={y(s.values[round])}
									r={5}
									fill={s.color}
									stroke={paper}
									strokeWidth={1.5}
								/>
							</g>
						))}
					</Drawing>
				);
			}}
		</Canvas>
	);
}
