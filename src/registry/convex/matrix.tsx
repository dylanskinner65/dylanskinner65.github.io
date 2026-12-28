import { useState } from "react";
import { MapGraph } from "@/registry/convex/graph";
import {
	balances as bs,
	edges,
	flowAt,
	incidence as inc,
	nodes as letters,
} from "@/registry/convex/model";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import { green, orange, pencil, rose } from "@/registry/visualization/colors";
import { Slider } from "@/registry/visualization/controls";
import { math } from "@/registry/visualization/math-text";
import { Equation, Workings } from "@/registry/visualization/workings";

const sign = (v: number, s: string) => (v > 0 ? `+${s}` : s);
export function Matrix() {
	const [row, setRow] = useState(1),
		[col, setColumn] = useState(0),
		[f, set] = useState(flowAt(2));
	const [hover, over] = useState<[number, number] | null>(null);
	const [r, c] = hover || [row, col],
		edge = edges[c];
	const balances = inc.map((line) => line.reduce((s, q, i) => s + q * f[i], 0));
	const errors = balances.filter((v, i) => v !== bs[i]).length;
	const choose = (nr: number, nc: number) => {
		over(null);
		setRow(nr);
		setColumn(nc);
	};
	const sum = inc[r]
		.map((v, i) => (v ? sign(v, (v < 0 ? "-" : "") + String(f[i])) : ""))
		.join("")
		.replace(/^\+/, "");
	const note = errors
		? `The balance is off at $${errors}$ locations. Look for the rows where the actual net flow differs from the supply or demand. Reset to restore the original shipments.`
		: `The column for $${edge[0]} \\to ${edge[1]}$ puts $+1$ in row $${edge[0]}$ and $-1$ in row $${edge[1]}$. Try changing the shipment and see which two balances change.`;
	return (
		<FigureFrame
			title="What does the matrix mean?"
			number={5}
			resetLabel="Reset matrix"
			reset={() => {
				choose(1, 0);
				set(flowAt(2));
			}}
			caption={note}
			details={
				<Workings>
					<p>
						Read across row <Tex>{letters[r]}</Tex>. Multiply each entry by the
						amount on its road, then add. A positive answer means more left than
						came in.
					</p>
					<Equation>{`(Ax)_{${letters[r]}}=${sum}=${balances[r]}`}</Equation>
					<p>
						We need <Tex>{`b_{${letters[r]}}=${bs[r]}`}</Tex>. A solution has to
						work for every row at once.
					</p>
				</Workings>
			}
		>
			<div className="sub">
				Select a row for a location or a column for a road.
			</div>
			<MapGraph mode={0} flows={f} inspect={c} activeRow={r} />
			<div className="matrix" onPointerLeave={() => over(null)}>
				<table aria-label="Incidence matrix and node balances">
					<thead>
						<tr>
							<th>
								<Tex>A</Tex>
							</th>
							{edges.map((e, i) => (
								<th key={e} data-lit={c === i}>
									<button
										type="button"
										aria-label={`Select road ${e}`}
										aria-pressed={col === i}
										onPointerMove={(e) =>
											e.pointerType === "mouse" && over([row, i])
										}
										onClick={() => choose(row, i)}
									>
										{e}
									</button>
								</th>
							))}
							<th>
								<Tex>Ax</Tex>
							</th>
							<th>
								<Tex>b</Tex>
							</th>
						</tr>
					</thead>
					<tbody>
						{inc.map((line, i) => (
							<tr key={letters[i]} data-lit={r === i}>
								<th>
									<button
										type="button"
										aria-label={`Select location ${letters[i]}`}
										aria-pressed={row === i}
										onPointerMove={(e) =>
											e.pointerType === "mouse" && over([i, col])
										}
										onClick={() => choose(i, col)}
									>
										{letters[i]}
									</button>
								</th>
								{line.map((v, j) => (
									<td
										key={edges[j]}
										data-lit={c === j}
										style={{
											color:
												r === i && c === j
													? undefined
													: v
														? v > 0
															? green
															: orange
														: pencil,
										}}
										onPointerMove={(e) =>
											e.pointerType === "mouse" && over([i, j])
										}
									>
										<Tex>{String(v)}</Tex>
									</td>
								))}
								<td data-bad={balances[i] !== bs[i]}>
									<Tex>{String(balances[i])}</Tex>
								</td>
								<td>
									<Tex>{String(bs[i])}</Tex>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<div className="row-sum">
				<span>Row {letters[r]}</span>
				<Tex>{`${sum}=${balances[r]}`}</Tex>
				<span style={{ color: balances[r] === bs[r] ? green : rose }}>
					{balances[r] === bs[r]
						? "Balanced"
						: `Off by ${Math.abs(balances[r] - bs[r])}`}
				</span>
			</div>
			<Slider
				label={math(`Edit $${edges[col][0]} \\to ${edges[col][1]}$`)}
				name={`Units on ${edges[col]}`}
				min={0}
				max={6}
				step={1}
				value={f[col]}
				format={String}
				onChange={(v) => {
					over(null);
					set(f.map((n, i) => (i === col ? v : n)));
				}}
			/>
		</FigureFrame>
	);
}
