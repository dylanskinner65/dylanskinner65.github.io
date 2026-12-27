import { memo, type PointerEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { FigureFrame } from "@/registry/figure-frame";
import { about, contour, rosenbrock } from "@/registry/optimization/model";
import { Actions, Controls, Dot, Row } from "@/registry/optimization/parts";
import { Tex } from "@/registry/tex";
import { blue, orange, primary } from "@/registry/visualization/colors";
import { Options, Slider } from "@/registry/visualization/controls";
import { Clip } from "@/registry/visualization/drawing";
import { fmt } from "@/registry/visualization/format";
import { dataPoint, usePress } from "@/registry/visualization/interaction";
import { Legend } from "@/registry/visualization/legend";
import { MathText } from "@/registry/visualization/math-text";
import { Plot } from "@/registry/visualization/plot";
import { MathLabel } from "@/registry/visualization/plot-label";
import {
	curvePath,
	type Frame,
	linearScale,
	linePath,
	type Range,
	snap,
	type XY,
} from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";

const across: Range = [-1.6, 1.6],
	up: Range = [-0.5, 2.5];
const start = { x: -1.2, y: 1 };
const inX = { min: -1.5, max: 1.5, step: 0.01 },
	inY = { min: -0.4, max: 2.4, step: 0.01 };
const levels = [480, 300, 180, 100, 55, 30, 15, 8, 5, 3, 1, 0.3, 0.05];
// The curves run a little past the plot, so its edges cut them.
const curves = levels.map((level) => contour(level, -1.7, 1.7));

/** The level curves. They only change with the size of the plot. */
const Contours = memo(function Contours({
	left,
	right,
	top,
	bottom,
}: {
	left: number;
	right: number;
	top: number;
	bottom: number;
}) {
	const x = linearScale(across, [left, right]),
		y = linearScale(up, [bottom, top]);
	return levels.map((level, i) => (
		<path
			key={level}
			d={`${linePath(curves[i].map((p) => ({ x: x(p.x), y: y(p.y) })))}Z`}
			fill={blue}
			fillOpacity={0.045}
			stroke={blue}
			strokeOpacity={0.19 + i * 0.045}
			strokeWidth={1.1}
		/>
	));
});

/** Like the plot's own `pick`, but a mouse can also drag straight up or down. */
function Field({ frame, pick }: { frame: Frame; pick: (point: XY) => void }) {
	const choose = (e: PointerEvent<HTMLElement>) =>
		pick(dataPoint(e, e.currentTarget, frame));
	const press = usePress({
		down(e) {
			if (e.pointerType === "mouse") choose(e);
			return true;
		},
		drag: choose,
		up: choose,
		anyDirection: true,
	});
	return (
		<div
			className="absolute inset-0 cursor-crosshair touch-pan-y touch-pinch-zoom select-none"
			{...press}
		/>
	);
}

function caption(value: number, following: boolean) {
	if (value === 0)
		return "Both squares are zero. Since neither can be negative, we’ve actually found the global minimum.";
	if (following)
		return "We’ve made the second term zero. Can we move along the valley and make the first term zero as well?";
	return "Try moving the point just a little across the valley. Now follow the valley instead. Which term makes it so easy to overshoot?";
}

/** Figure 5: the Rosenbrock function from above, with its valley marked. */
export function Valley() {
	const [x, setX] = useState(start.x);
	const [free, setFree] = useState(start.y);
	const [following, setFollowing] = useState(false);
	const y = following ? x * x : free;
	const squares = rosenbrock(x, y);
	const value = squares[0] + squares[1];
	return (
		<FigureFrame
			number={5}
			title="Follow the Rosenbrock valley"
			resetLabel="Reset valley"
			reset={() => {
				setX(start.x);
				setFree(start.y);
				setFollowing(false);
			}}
			caption={caption(value, following)}
			details={
				<Workings>
					<Equation>{"f(x,y)=(1-x)^2+100(y-x^2)^2"}</Equation>
					<Equation>
						{`f(${fmt(x, 2)},${fmt(y, following ? 4 : 2)})${about(squares, 4)}`}
					</Equation>
					<p>
						<MathText>
							{
								"Recall that setting the derivative with respect to $y$ equal to zero gives us $y=x^2$. Along this curve we only have the first square left."
							}
						</MathText>
					</p>
				</Workings>
			}
		>
			<Options
				label="Movement"
				names={["Move freely", "Follow the valley"]}
				active={following ? 1 : 0}
				select={(i) => {
					// Let go of the valley where the reader left it.
					if (i === 0 && following) setFree(snap(y, inY));
					setFollowing(i === 1);
				}}
			/>
			<Row>
				<Tex>{"(1-x)^2+100(y-x^2)^2"}</Tex>
				<Tex>{`f${about(value, 4)}`}</Tex>
			</Row>
			<Plot
				x={{ domain: across, ticks: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5] }}
				y={{ domain: up, ticks: [-0.5, 0, 0.5, 1, 1.5, 2, 2.5] }}
				height={[259, 320]}
				margin={{ left: 38, right: 17, bottom: 29 }}
				label={`Contours of the Rosenbrock function. At x = ${fmt(x, 2)} and y = ${fmt(y, following ? 4 : 2)} the value is ${fmt(value, 4)}.`}
				overlay={(frame) => (
					<Field
						frame={frame}
						pick={(point) => {
							setX(snap(point.x, inX));
							if (!following) setFree(snap(point.y, inY));
						}}
					/>
				)}
			>
				{(frame) => (
					<>
						<Clip frame={frame}>
							<Contours
								left={frame.left}
								right={frame.right}
								top={frame.top}
								bottom={frame.bottom}
							/>
							<path
								d={curvePath(
									...across,
									frame.x,
									(v) => frame.y(v * v),
									frame.top - 9,
									frame.bottom,
								)}
								fill="none"
								stroke={orange}
								strokeWidth={2.3}
								strokeDasharray="6 4"
							/>
						</Clip>
						<MathLabel
							x={frame.x(0)}
							y={frame.y(1.95)}
							size={16}
							color={orange}
							halo
						>
							{"y=x^2"}
						</MathLabel>
						<circle
							cx={frame.x(x)}
							cy={frame.y(y)}
							r={14}
							fill={primary}
							opacity={0.24}
						/>
						<Dot x={frame.x(x)} y={frame.y(y)} r={6.5} />
					</>
				)}
			</Plot>
			<Legend
				items={[
					[primary, "Your point", "dot"],
					[orange, "Valley", "dash"],
					[blue, "Equal values"],
				]}
			/>
			<Controls>
				<Slider
					label={<Tex>x</Tex>}
					name="Position x"
					value={x}
					onChange={setX}
					{...inX}
				/>
				{following ? (
					<div className="pointer-events-none flex h-11 items-center justify-between">
						<Tex>{"y=x^2"}</Tex>
						<Tex>{fmt(y, 4)}</Tex>
					</div>
				) : (
					<Slider
						label={<Tex>y</Tex>}
						name="Position y"
						value={free}
						onChange={setFree}
						{...inY}
					/>
				)}
			</Controls>
			<Actions>
				<span className="text-xs text-muted-foreground @lg:text-sm">
					{value === 0 && "Minimum reached"}
				</span>
				<Button
					variant="flat-outline"
					className="h-11"
					onClick={() => {
						setX(1);
						setFree(1);
					}}
				>
					Show minimum
				</Button>
			</Actions>
		</FigureFrame>
	);
}
