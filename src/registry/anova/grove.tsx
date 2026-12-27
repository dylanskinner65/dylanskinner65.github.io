import { grand, heights, stats } from "@/registry/anova/model";
import {
	blue,
	green,
	orange,
	paper,
	pencil,
} from "@/registry/visualization/colors";
import { Label } from "@/registry/visualization/drawing";
import { fmt } from "@/registry/visualization/format";
import { Plot } from "@/registry/visualization/plot";
import { MathLabel } from "@/registry/visualization/plot-label";
export const names = ["Control", "Deficient", "Slow-release"],
	colors = [blue, orange, green];
export function Seedling({
	x,
	y,
	base,
	step,
	i,
	c,
}: {
	x: number;
	y: number;
	base: number;
	step: number;
	i: number;
	c: string;
}) {
	const h = base - y,
		w = Math.min(11, step * 0.49),
		s = i % 2 ? 1 : -1;
	return (
		<g
			transform={`translate(${x} ${base})`}
			fill={c}
			stroke={c}
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth={step > 12 ? 1.55 : 1.12}
		>
			<path
				fill="none"
				d={`M0 0 Q${s * w * 0.4} ${-h * 0.43} 0 ${-h + w * 1.38}`}
			/>
			{[0, 0.22, 0.44, 0.66].map((q, k) => {
				if (k > 0 && (h * (1 - q) < w * 2.6 || (h < 65 && k > 1))) return null;
				const d = -h + w * 1.38 + q * h,
					dx = s * w * 0.16 * Math.sin(Math.PI * q),
					side = s * (k % 2 ? 1 : -1);
				return (
					<g key={q} transform={`translate(${dx} ${d})`}>
						{[1, -1].map((t) => {
							const r = side * t * w,
								a = k === 0 && t === 1 ? 1.38 : k === 0 ? 1 : 0.86;
							return (
								<path
									key={t}
									fillOpacity={t === 1 ? 0.28 : 0.12}
									d={`M0 0 Q${r} ${-w * 0.14} ${r * 0.86} ${-w * a} Q${r * 0.03} ${-w * a * 0.78} 0 0`}
								/>
							);
						})}
					</g>
				);
			})}
		</g>
	);
}
function point(i: number, u: number, v: number, r: number, c: string) {
	const props = { fill: c, stroke: paper, strokeWidth: 1.25 };
	return i === 0 ? (
		<circle cx={u} cy={v} r={r} {...props} />
	) : i === 1 ? (
		<rect
			x={u - r}
			y={v - r}
			width={2 * r}
			height={2 * r}
			rx={1.6}
			{...props}
		/>
	) : (
		<path
			d={`M${u} ${v - r * 1.27}l${r * 1.2} ${r * 1.27}l${-r * 1.2} ${r * 1.27}l${-r * 1.2} ${-r * 1.27}Z`}
			{...props}
		/>
	);
}
export function Grove({
	trees = false,
	show = true,
	spread = 1,
	gap = 1,
	mode = "",
	height = 245,
}) {
	const { centers, groups } = stats(spread, gap),
		max = trees ? 30 : 36;
	const inside = mode === "within",
		outside = mode === "between";
	return (
		<Plot
			label={`Tree heights by fertilizer. ${show ? names.map((n, j) => `${n} mean ${fmt(centers[j], 2)}`).join(", ") : "Ten trees per group."}`}
			x={{ domain: [0, 3], ticks: [] }}
			y={{
				domain: [0, max],
				ticks:
					max === 36 ? [0, 6, 12, 18, 24, 30, 36] : [0, 5, 10, 15, 20, 25, 30],
			}}
			height={[height - 28, height]}
			margin={{ left: 26, right: 3, top: 12, bottom: 52 }}
		>
			{({ width, x, y, bottom }) => {
				const narrow = width < 440;
				return (
					<>
						{mode && (
							<path
								d={`M${x(0)} ${y(grand)}H${x(3)}`}
								stroke={pencil}
								strokeWidth="1.45"
								strokeDasharray="4 4"
							/>
						)}
						{groups.map((group, j) => {
							const c = colors[j],
								mid = x(j + 0.5),
								start = x(j + 0.045),
								end = x(j + 0.955),
								step = (end - start) / 10,
								m = y(centers[j]);
							return (
								<g key={c}>
									{trees && (
										<path
											d={`M${start} ${bottom}H${end}`}
											stroke={c}
											strokeWidth="2.4"
											strokeLinecap="round"
										/>
									)}
									{show && !trees && (
										<path
											d={`M${start} ${m}H${end}`}
											stroke={c}
											strokeWidth="2.1"
											strokeLinecap="round"
											opacity=".86"
										/>
									)}
									{group.map((val, i) => {
										const u = start + step * (i + 0.5),
											v = y(val);
										return trees ? (
											<Seedling
												key={heights[j][i]}
												x={u}
												y={v}
												base={bottom}
												step={step}
												i={i + j}
												c={c}
											/>
										) : (
											<g key={heights[j][i]} opacity={outside ? 0.24 : 1}>
												{inside && (
													<path
														d={`M${u} ${v}V${m}`}
														stroke={c}
														strokeWidth={narrow ? 1.7 : 2.5}
														opacity=".54"
													/>
												)}
												{point(j, u, v, Math.min(5.6, step * 0.47), c)}
											</g>
										);
									})}
									{outside && (
										<path
											d={`M${mid} ${m}V${y(grand)}`}
											stroke={c}
											strokeWidth="6"
											strokeLinecap="round"
											opacity=".75"
										/>
									)}
									{show && (
										<>
											{trees &&
												[paper, c].map((s, k) => (
													<path
														key={s}
														d={`M${start} ${m}H${end}`}
														stroke={s}
														strokeWidth={k ? 2.5 : 5.5}
														strokeLinecap="round"
														strokeDasharray={"6 4"}
													/>
												))}
											<MathLabel
												x={mid}
												y={bottom + 36}
												size={narrow ? 15 : 17}
												color={c}
											>
												{fmt(centers[j], 2)}
											</MathLabel>
										</>
									)}
									<Label
										x={mid}
										y={bottom + 16}
										size={narrow ? 12 : 14}
										weight={600}
										color={c}
									>
										{names[j]}
									</Label>
								</g>
							);
						})}
					</>
				);
			}}
		</Plot>
	);
}
