import { lastRound, observed } from "@/registry/boosting/model";
import { useBoosting } from "@/registry/boosting/session";
import {
	ink,
	paper,
	pencil,
	primary,
	rose,
} from "@/registry/visualization/colors";
import { fmt } from "@/registry/visualization/format";
import { Inspector } from "@/registry/visualization/interaction";
import { Plot } from "@/registry/visualization/plot";
import { PlotLabel } from "@/registry/visualization/plot-label";
import { isNarrow, linePath, snap } from "@/registry/visualization/scale";

type Series = { values: number[]; color: string; dashed?: boolean };

const points = { min: 0, max: observed.length - 1, step: 1 };
const rounds = { min: 0, max: lastRound, step: 1 };

/**
 * The points with one or two step functions through them. Every tree gives one
 * value per point, so each step is as wide as its point's column.
 */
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
	const describe = (i: number) =>
		`Point ${i + 1}, ${residuals ? "residual" : "observed"} ${fmt(values[i], 2)}, ${series.map((s) => `${s.dashed ? "dashed" : "solid"} line ${fmt(s.values[i], 2)}`).join(", ")}`;
	return (
		<Plot
			x={{ domain: [-0.5, values.length - 0.5], ticks: [] }}
			y={
				residuals
					? { domain: [-5, 5], ticks: [-4, -2, 0, 2, 4] }
					: { domain: [0, 10], ticks: [0, 2, 4, 6, 8, 10] }
			}
			label={describe(point)}
			height={mode ? [248, 280] : [199, 216]}
			margin={{ top: 14, right: 9, bottom: 30, left: 28 }}
			pick={(at) => update({ point: snap(at.x, points) })}
			overlay={(frame) => {
				const step = frame.x(1) - frame.x(0);
				return (
					<>
						{[0, 4, 8, 12, 17]
							.filter((i) => Math.abs(i - point) * step > 23)
							.map((i) => (
								<PlotLabel
									key={i}
									frame={frame}
									x={frame.x(i)}
									y={frame.bottom + 13}
									size={isNarrow(frame.width) ? 12 : 14}
								>
									{i + 1}
								</PlotLabel>
							))}
						<PlotLabel
							frame={frame}
							x={frame.x(point)}
							y={frame.bottom + 13}
							color={primary}
						>{`\\mathbf{${point + 1}}`}</PlotLabel>
						<Inspector
							name="Inspect an observation"
							count={values.length}
							index={point}
							// One point is always selected, so leaving keeps it.
							select={(i) => i !== null && update({ point: i })}
							valueText={describe}
						/>
					</>
				);
			}}
		>
			{({ width, x, y, top, bottom }) => {
				const half = (x(1) - x(0)) / 2;
				const narrow = isNarrow(width);
				return (
					<>
						<rect
							x={x(point) - half * 0.9}
							y={top}
							width={half * 1.8}
							height={bottom - top}
							rx={4}
							fill={primary}
							opacity=".09"
						/>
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
								d={linePath(
									s.values.flatMap((v, i) => [
										{ x: x(i) - half, y: y(v) },
										{ x: x(i) + half, y: y(v) },
									]),
								)}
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
					</>
				);
			}}
		</Plot>
	);
}

/** Training error after every round. Pressing it moves to that round. */
export function ErrorPlot({ series }: { series: Series[] }) {
	const { round, update } = useBoosting();
	return (
		<Plot
			x={{ domain: [0, lastRound], ticks: [0, 5, 10, 15, 20] }}
			y={{ domain: [0, 7], ticks: [0, 3, 6] }}
			label={`Training mean squared error by round. ${series.map((s) => `${s.dashed ? "Dashed" : "Solid"} line from ${fmt(s.values[0], 2)} to ${fmt(s.values[lastRound])} at round ${lastRound}`).join(". ")}`}
			height={[111, 111]}
			margin={{ top: 8, bottom: 25, left: 28 }}
			pick={(at) => update({ round: snap(at.x, rounds) })}
		>
			{({ x, y, top, bottom }) => (
				<>
					<path
						d={`M${x(round)} ${top}V${bottom}`}
						stroke={pencil}
						strokeDasharray="3 3"
					/>
					{series.map((s) => (
						<g key={s.color}>
							<path
								fill="none"
								stroke={s.color}
								strokeWidth={2.4}
								strokeDasharray={s.dashed ? "5 3" : undefined}
								strokeLinejoin="round"
								d={linePath(s.values.map((v, i) => ({ x: x(i), y: y(v) })))}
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
				</>
			)}
		</Plot>
	);
}
