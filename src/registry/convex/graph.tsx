import {
	balances as bs,
	costs,
	edges,
	incidence as inc,
	nodes as letters,
} from "@/registry/convex/model";
import {
	green,
	ink,
	orange,
	paper,
	pencil,
	primary,
	purple,
} from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";
import { MathLabel as M } from "@/registry/visualization/plot-label";
export function Node({
	x,
	y,
	r,
	name,
	net = 0,
	side = -1,
}: {
	x: number;
	y: number;
	r: number;
	name: string;
	net?: number;
	side?: number;
}) {
	const col = net > 0 ? green : net < 0 ? orange : ink;
	return (
		<>
			<circle cx={x} cy={y} r={r} fill={paper} stroke={col} strokeWidth={1.7} />
			<circle
				cx={x}
				cy={y}
				r={r - 1}
				fill={col}
				fillOpacity={net ? 0.075 : 0.045}
			/>
			<M
				x={x}
				y={y}
				color={ink}
				size={r > 20 ? 19 : 16}
			>{`\\mathrm{${name}}`}</M>
			{!!net && (
				<M x={x} y={y + side * (r + 16)} color={col} size={r > 20 ? 17 : 15}>
					{(net > 0 ? "+" : "") + String(net)}
				</M>
			)}
		</>
	);
}
export function Edge({
	a,
	b,
	r,
	text,
	c,
	flow,
	secondary = false,
	dashed = false,
	small = false,
}: {
	a: number[];
	b: number[];
	r: number;
	text: number;
	c: string;
	flow: number;
	secondary?: boolean;
	dashed?: boolean;
	small?: boolean;
}) {
	const [x, y] = a,
		[X, Y] = b,
		angle = Math.atan2(Y - y, X - x),
		l = Math.hypot(Y - y, X - x);
	const w = flow === 0 ? 1.25 : 1.75 + flow * 0.65;
	return (
		<g>
			<g transform={`translate(${x},${y}) rotate(${(angle * 180) / Math.PI})`}>
				<line
					x1={r + 3}
					y1="0"
					x2={l - r - 10}
					y2="0"
					strokeWidth={w}
					stroke={c}
					strokeOpacity={secondary ? 0.65 : 0.92}
					strokeDasharray={dashed ? "4 4" : ""}
				/>
				<path
					d={`M${l - r - 2} 0l-10 -5.2v10Z`}
					fill={c}
					opacity={secondary ? 0.72 : 1}
				/>
			</g>
			<circle
				cx={(x + X) / 2}
				cy={(y + Y) / 2}
				r={small ? 10 : 12}
				fill={paper}
				stroke={c}
				strokeOpacity=".32"
			/>
			<M x={(x + X) / 2} y={(y + Y) / 2} size={small ? 14 : 16} color={c}>
				{text}
			</M>
		</g>
	);
}
export function MapGraph({
	mode,
	flows,
	missing,
	inspect,
	activeRow = -1,
	capacity,
}: {
	mode: number;
	flows: number[];
	missing?: number;
	inspect?: number;
	activeRow?: number;
	capacity?: boolean;
}) {
	function edgeColor(i: number) {
		if (inspect != null) {
			if (inspect === i) return primary;
			const direction = inc[activeRow][i];
			return direction === 1 ? green : direction === -1 ? orange : pencil;
		}
		if (edges[i] === "BF") return purple;
		if (capacity) return edges[i] === "BC" ? green : pencil;
		return edges[i] === "BC" || edges[i] === "CF" ? primary : pencil;
	}
	return (
		<Canvas max={595}>
			{(width) => {
				const small = width < 440,
					h = small ? 239 : 277,
					r = small ? 17 : 22,
					dy = r + 32;
				const loc = Object.fromEntries(
					letters.map((a, j) => [
						a,
						[
							r + 11 + ((width - 2 * r - 22) * (j % 3)) / 2,
							j < 3 ? dy : h - dy,
						],
					]),
				);
				return (
					<Drawing
						width={width}
						height={h}
						label={`${mode ? "Unit costs" : "Flow"} on each edge. ${edges.map((e, i) => `${e}: ${(mode ? costs : flows)[i]}`).join(", ")}`}
					>
						{edges.map(([a, b], i) => {
							const col = edgeColor(i);
							return (
								<Edge
									key={edges[i]}
									a={loc[a]}
									b={loc[b]}
									r={r}
									c={col}
									flow={mode ? 1 : inspect === i ? 6 : flows[i]}
									secondary={col === pencil}
									small={small}
									dashed={!mode && !flows[i]}
									text={(mode ? costs : flows)[i]}
								/>
							);
						})}
						{Object.entries(loc).map(([name, [x, y]], i) => (
							<g key={name}>
								{(activeRow === i ||
									(missing != null && [1, 5].includes(i))) && (
									<circle
										cx={x}
										cy={y}
										r={r + 4}
										stroke={
											activeRow === i ? primary : missing ? orange : green
										}
										strokeWidth={2}
										fill="none"
									/>
								)}
								<Node
									{...{ x, y, r, name }}
									net={missing != null ? 0 : bs[i]}
									side={i < 3 ? -1 : 1}
								/>
								{missing != null && (
									<Label
										x={x}
										y={y + (i < 3 ? -1 : 1) * (r + 17)}
										color={
											i === 1 || i === 5 ? (missing ? orange : green) : pencil
										}
										size={small ? 12 : 14}
									>
										{
											[
												"Sends 10",
												missing ? `${missing} left` : "All sent",
												"Keeps 2",
												"Keeps 3",
												"Adds 4",
												`${10 - missing} of 10`,
											][i]
										}
									</Label>
								)}
							</g>
						))}
					</Drawing>
				);
			}}
		</Canvas>
	);
}
