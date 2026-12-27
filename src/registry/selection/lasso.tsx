import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FigureFrame } from "@/registry/figure-frame";
import {
	end,
	formatPenalty,
	names,
	nearestIndex,
	path,
	penalties,
	project,
	selectedIndex,
} from "@/registry/selection/model";
import { Tex } from "@/registry/tex";
import {
	blue,
	green,
	ink,
	orange,
	paper,
	pencil,
} from "@/registry/visualization/colors";
import { Slider } from "@/registry/visualization/controls";
import { Label } from "@/registry/visualization/drawing";
import { fmt } from "@/registry/visualization/format";
import { Legend } from "@/registry/visualization/legend";
import { Plot } from "@/registry/visualization/plot";
import { linePath } from "@/registry/visualization/scale";
import { Workings } from "@/registry/visualization/workings";

const colors = [pencil, orange, pencil, blue, pencil, green, pencil, pencil];
const dashDot = "9 2 2 2";
export function Lasso() {
	const [index, setIndex] = useState(selectedIndex);
	const { position, slopes } = path[index];
	const active = slopes.filter(Boolean).length;
	const best = index === selectedIndex;
	return (
		<FigureFrame
			number={3}
			title="When do slopes hit zero?"
			resetLabel="Reset to BIC choice"
			reset={() => setIndex(selectedIndex)}
			caption={
				best
					? "BIC picks $\\alpha\\approx 0.033225$. Europe reaches zero, leaving $7$ features. Slide right to see which ones stay."
					: active === 0
						? "At this penalty all slopes are zero. Every car gets the same prediction, the mean MPG of the training cars."
						: active === 8
							? "All $8$ features are active. Watch the lines meet zero as the penalty increases."
							: `At this penalty $${active}$ of the $8$ slopes are nonzero. A line can touch zero and later reappear. Try following displacement.`
			}
			details={
				<Workings>
					<p>
						The fit uses the original feature units. The plot rescales each
						slope by its training standard deviation for comparison. The
						horizontal scale is <Tex>{"\\log_{10}(1+100\\alpha)"}</Tex>, labeled
						in penalty units.
					</p>
					<div className="grid grid-cols-1 @md:grid-cols-2 gap-x-6">
						{slopes.map((v, j) => (
							<div
								key={names[j]}
								className="flex justify-between py-1 border-t"
								style={{ color: v === 0 ? pencil : ink }}
							>
								{names[j]}
								<Tex>
									{v === 0 ? "0" : Math.abs(v) < 0.005 ? fmt(v, 6) : fmt(v, 2)}
								</Tex>
							</div>
						))}
					</div>
				</Workings>
			}
		>
			<Legend
				items={[
					[blue, "Weight"],
					[green, "Model year", "dash"],
					[
						orange,
						"Displacement",
						<svg key="displacement" width="17" height="14" aria-hidden="true">
							<path
								d="M0 7H17"
								stroke={orange}
								strokeWidth="2.5"
								strokeDasharray={dashDot}
							/>
						</svg>,
					],
					[pencil, "Others", "dots"],
				]}
			/>
			<div className="text-xs text-muted-foreground font-medium mt-2">
				MPG per standard deviation
			</div>
			<Plot
				label={`Penalty ${formatPenalty(penalties[index])}, ${active} nonzero slopes.`}
				x={{
					domain: [0, end],
					ticks: [0, 0.1, 1, 10, 100, 1000].map(project),
					format: (v) => String(Math.round(10 ** v - 1) / 100),
					title: "Penalty",
				}}
				y={{ domain: [-7.3, 3.6], ticks: [-6, -4, -2, 0, 2] }}
				height={[245, 284]}
				margin={{ left: 28, right: 12, bottom: 45 }}
				pick={({ x }) => setIndex(nearestIndex(x))}
			>
				{({ x, y, left, right, top, bottom }) => (
					<>
						<line
							x1={left}
							x2={right}
							y1={y(0)}
							y2={y(0)}
							stroke={pencil}
							strokeWidth="1.25"
						/>
						{[0, 2, 4, 6, 7, 1, 5, 3].map((j) => (
							<path
								key={j}
								d={linePath(
									path.map((p) => ({ x: x(p.position), y: y(p.slopes[j]) })),
								)}
								stroke={colors[j]}
								fill="none"
								strokeWidth={colors[j] === pencil ? 1.65 : 2.5}
								opacity={colors[j] === pencil ? 0.72 : 1}
								strokeDasharray={
									colors[j] === pencil
										? "2 3"
										: j === 5
											? "6 3"
											: j === 1
												? dashDot
												: undefined
								}
							/>
						))}
						<line
							x1={x(position)}
							x2={x(position)}
							y1={top}
							y2={bottom}
							stroke={ink}
							strokeWidth={1.3}
						/>
						{slopes.map(
							(v, j) =>
								v !== 0 && (
									<circle
										key={names[j]}
										cx={x(position)}
										cy={y(v)}
										r={4.6}
										stroke={paper}
										strokeWidth={1.5}
										fill={colors[j]}
									/>
								),
						)}
						<Label
							x={x(position) + (position > end * 0.6 ? -9 : 9)}
							y={y(-3.6)}
							anchor={position > end * 0.6 ? "end" : "start"}
							halo
							size={12}
						>
							{best ? "BIC choice" : active ? "Selected penalty" : "Mean only"}
						</Label>
					</>
				)}
			</Plot>
			<div className="[&_output]:w-20">
				<Slider
					label={
						<>
							Penalty <Tex>{"\\alpha"}</Tex>
						</>
					}
					name="Lasso penalty"
					value={index}
					max={path.length - 1}
					step={1}
					format={(i) => formatPenalty(penalties[i])}
					valueText={formatPenalty(penalties[index])}
					onChange={setIndex}
				/>
			</div>
			<div className="flex items-center justify-between gap-2 text-sm">
				<div>
					<Tex>{active}</Tex> of <Tex>8</Tex> features kept
				</div>
				<Button
					variant="secondary"
					className="h-11"
					onClick={() => setIndex(selectedIndex)}
				>
					Use BIC
				</Button>
			</div>
		</FigureFrame>
	);
}
