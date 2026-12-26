import { Mark } from "@/registry/tree/drawing";
import { names, type Patient, patients } from "@/registry/tree/model";
import { blue, pencil, rose, rule } from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";
import { signed } from "@/registry/visualization/format";
import { PlotLabel } from "@/registry/visualization/plot-label";
import { curvePath } from "@/registry/visualization/scale";
import type { Split } from "@/registry/xgboost/model";

export function SplitTree({ split }: { split: Split }) {
	return (
		<Canvas max={620}>{(width) => <Tree width={width} split={split} />}</Canvas>
	);
}
function Tree({
	width,
	split: { name, yes, no },
}: {
	width: number;
	split: Split;
}) {
	const small = width < 460,
		height = small ? 278 : 307,
		mid = width / 2;
	const gap = Math.min(48, width / 8.3),
		r = Math.min(14, gap * 0.38);
	const top = 23,
		node = small ? 54 : 62,
		bottom = node + 36,
		row = bottom + (small ? 59 : 65);
	const scale = (small ? 32 : 39) / Math.max(3.3, Math.max(yes.d, no.d) * 0.68);
	const base = row + (small ? 66 : 74),
		rx = Math.min(width * 0.192, 91);
	const sizes = { width, height };
	const arms = [yes, no].map((leaf, j) => {
		const side = j ? 1 : -1,
			cx = mid + side * width * 0.251,
			sx = mid + side * 32;
		const spacing = Math.min(gap, (width * 0.49 - 9) / leaf.rows.length);
		const x = (v: number) => cx + (v * rx) / 1.35;
		const y = (v: number) => base - scale * leaf.cost(v);
		return {
			leaf,
			cx,
			sx,
			answer: j ? "No" : "Yes",
			x,
			y,
			markers: leaf.rows.map((p, i) => ({
				p,
				x: cx + spacing * (i - (leaf.rows.length - 1) / 2),
				y: row,
			})),
		};
	});
	const roots = patients.map((p, i) => ({
		p,
		x: mid + gap * (i - 2.5),
		y: top,
	}));
	const markers = [...roots, ...arms.flatMap((a) => a.markers)];
	const color = (p: Patient) => (p.attack ? rose : blue);
	return (
		<>
			<Drawing
				{...sizes}
				label={`${name}? Yes, patients ${names(yes.rows)}, update ${signed(yes.w)}. No, patients ${names(no.rows)}, update ${signed(no.w)}.`}
			>
				{roots.map(({ p, x }, i) => {
					const end = mid + (i - 2.5) * 17;
					return (
						<path
							key={p.id}
							d={`M${x} ${top}C${x} ${node - 9} ${end} ${node - 14} ${end} ${node}`}
							fill="none"
							stroke={color(p)}
							strokeWidth={1.3}
						/>
					);
				})}
				{arms.map(({ leaf, cx, sx, x, y, markers, answer }) => (
					<g key={answer}>
						<path
							d={`M${sx} ${bottom}C${sx} ${bottom + 17} ${cx} ${bottom + 7} ${cx} ${row - 21}`}
							stroke={pencil}
							fill="none"
							strokeWidth={1.5}
						/>
						<rect
							x={cx - 16}
							y={row - 41}
							width={32}
							height={18}
							rx={8}
							fill="var(--background)"
						/>
						<Label x={cx} y={row - 32} weight={600} color={pencil}>
							{answer}
						</Label>
						{markers.map(({ p, x }) => (
							<path
								key={p.id}
								d={`M${cx} ${row - 21}Q${x} ${row - 21} ${x} ${row}`}
								stroke={color(p)}
								strokeWidth={1.4}
								fill="none"
							/>
						))}
						<path
							d={`M${cx} ${base - 42}v62`}
							stroke={rule}
							strokeDasharray="3 3"
						/>
						<path d={`M${cx - rx} ${base}h${rx * 2}`} stroke={pencil} />
						<path
							d={curvePath(-1.35, 1.35, x, y, base - (small ? 43 : 49), height)}
							fill="none"
							stroke={blue}
							strokeWidth={2.2}
						/>
						<circle
							cx={x(leaf.w)}
							cy={y(leaf.w)}
							r={4.8}
							fill={blue}
							stroke="var(--background)"
							strokeWidth={1.6}
						/>
					</g>
				))}
				<rect
					x={mid - 62}
					y={node}
					width={124}
					height={36}
					rx={7}
					fill="var(--card)"
					stroke={pencil}
				/>
				<Label x={mid} y={node + 18} size={14} weight={600}>
					{name}?
				</Label>
				{markers.map(({ p, x, y }) => (
					<Mark
						key={`${p.id}-${y}`}
						x={x}
						y={y}
						r={r}
						attack={p.attack}
						fill={color(p)}
					/>
				))}
			</Drawing>
			{markers.map(({ p, x, y }) => (
				<PlotLabel
					key={`${p.id}-${y}`}
					frame={sizes}
					x={x}
					y={y}
					size={Math.min(16, r * 1.28)}
					color="var(--background)"
				>{`\\mathbf{${p.id}}`}</PlotLabel>
			))}
			{arms.map(({ leaf, cx, answer }) => (
				<PlotLabel
					key={answer}
					frame={sizes}
					x={cx}
					y={height - 14}
					size={small ? 14 : 16}
					color={blue}
				>{`w_\\ell^*\\approx ${signed(leaf.w)}`}</PlotLabel>
			))}
		</>
	);
}
