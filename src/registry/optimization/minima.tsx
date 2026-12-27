import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FigureFrame } from "@/registry/figure-frame";
import { about, valleys } from "@/registry/optimization/model";
import { Actions, Controls, Dot, Row } from "@/registry/optimization/parts";
import { Tex } from "@/registry/tex";
import { ink, paper, pencil, primary } from "@/registry/visualization/colors";
import { Options, Slider } from "@/registry/visualization/controls";
import { fmt } from "@/registry/visualization/format";
import { Plot } from "@/registry/visualization/plot";
import { curvePath, snap } from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";

const edge = 1.55;
const range = { min: -1.52, max: 1.52, step: 0.01 };

function caption(x: number, equal: boolean) {
	if (Math.abs(x) === 1 && equal)
		return "Both points give us the same minimum value. We have two minimizers, but only one minimum value.";
	if (x === 1)
		return "Take a small step to either side. We go uphill both ways. Does that mean we’ve found the lowest point on the graph?";
	if (x === -1)
		return "We’ve found the global minimum. The bottom of the other valley is still a local minimum.";
	if (x === 0 && equal)
		return "We can go downhill in either direction. The point in the middle is a local maximum.";
	return "Drag the point to the bottom of either valley and compare the function values.";
}

/** Figure 1: two valleys, and a point to drag along them. */
export function Minima() {
	const [x, setX] = useState(1);
	const [equal, setEqual] = useState(false);
	const f = (v: number) => valleys(v, equal);
	return (
		<FigureFrame
			number={1}
			title="Can we go any lower?"
			resetLabel="Reset point"
			reset={() => {
				setX(1);
				setEqual(false);
			}}
			caption={caption(x, equal)}
			details={
				<Workings>
					<Equation>
						{equal
							? "f(x)=(x^2-1)^2"
							: "f(x)=(x^2-1)^2+0.2\\left(2+3x-x^3\\right)"}
					</Equation>
					<Equation>
						{`\\underset{x\\in\\mathbb{R}}{\\operatorname{argmin}}\\ f(x)=${equal ? "\\{-1,1\\}" : "\\{-1\\}"}`}
					</Equation>
				</Workings>
			}
		>
			<Options
				label="Valley depths"
				names={["Different depths", "Equal depths"]}
				active={equal ? 1 : 0}
				select={(i) => setEqual(i === 1)}
			/>
			<Row>
				<Tex>{`x=${fmt(x, 2)}`}</Tex>
				<Tex>{`f(x)${about(f(x), 4)}`}</Tex>
			</Row>
			<Plot
				x={{ domain: [-edge, edge], ticks: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5] }}
				y={{ domain: [-0.12, 2.64], ticks: [0, 0.5, 1, 1.5, 2, 2.5] }}
				margin={{ right: 19, bottom: 30 }}
				height={[226, 275]}
				label={`Two valleys of ${equal ? "equal depth" : "different depths, with the deeper one on the left"}. At x = ${fmt(x, 2)} the function is ${fmt(f(x), 4)}.`}
				pick={(point) => setX(snap(point.x, range))}
			>
				{({ x: across, y: up, left, top, bottom }) => {
					const curve = curvePath(
						-edge,
						edge,
						across,
						(v) => up(f(v)),
						top,
						bottom,
					);
					return (
						<>
							<path
								d={`${curve}V${up(0)}H${left}Z`}
								fill={primary}
								opacity={0.065}
							/>
							<path d={curve} fill="none" stroke={ink} strokeWidth={2.3} />
							<path
								d={`M${left} ${up(f(x))}H${across(x)}`}
								stroke={primary}
								strokeWidth={1.5}
								strokeDasharray="5 4"
							/>
							{[-1, 1].map((v) => (
								<circle
									key={v}
									cx={across(v)}
									cy={up(f(v))}
									r={5}
									fill={paper}
									stroke={pencil}
									strokeWidth={1.6}
								/>
							))}
							<circle
								cx={across(x)}
								cy={up(f(x))}
								r={16}
								fill={primary}
								opacity={0.15}
							/>
							<Dot x={across(x)} y={up(f(x))} r={7} />
						</>
					);
				}}
			</Plot>
			<Controls>
				<Slider label="Position" value={x} onChange={setX} {...range} />
			</Controls>
			<Actions>
				<Button
					variant="flat-outline"
					className="h-11"
					onClick={() => setX(-1)}
				>
					Left valley
				</Button>
				<Button variant="flat-outline" className="h-11" onClick={() => setX(1)}>
					Right valley
				</Button>
			</Actions>
		</FigureFrame>
	);
}
