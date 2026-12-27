import { type PointerEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { FigureFrame } from "@/registry/figure-frame";
import {
	about,
	along,
	direction,
	slope as slopeAt,
} from "@/registry/optimization/model";
import {
	Actions,
	Controls,
	Dot,
	Row,
	Verdict,
} from "@/registry/optimization/parts";
import { Tex } from "@/registry/tex";
import {
	blue,
	ink,
	pencil,
	primary,
	rule,
} from "@/registry/visualization/colors";
import { Slider } from "@/registry/visualization/controls";
import { Canvas, Drawing } from "@/registry/visualization/drawing";
import { fmt } from "@/registry/visualization/format";
import { dataPoint, usePress } from "@/registry/visualization/interaction";
import { Legend } from "@/registry/visualization/legend";
import { MathText } from "@/registry/visualization/math-text";
import { Plot } from "@/registry/visualization/plot";
import { MathLabel } from "@/registry/visualization/plot-label";
import { curvePath, plotFrame } from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";

const START = 135;

function caption(degrees: number, slope: number) {
	if (degrees === 180)
		return "This is the direction of steepest descent. Of all the unit vectors we could have chosen, this one gives us the most negative slope.";
	if (slope === 0)
		return "Our direction is tangent to a level curve. The slope starts at zero, but a step in this direction still takes us uphill.";
	if (slope < 0)
		return "A small step in this direction decreases the function. Can we choose a direction that decreases it even faster?";
	return "We’re headed uphill. Try turning the arrow until the tangent slopes down.";
}

/** Level curves of x² + y², with an arrow at p = (1, 0) that follows a press. */
function Compass({
	width,
	degrees,
	turn,
}: {
	width: number;
	degrees: number;
	turn: (degrees: number) => void;
}) {
	const height = width < 260 ? 180 : 236,
		unit = Math.min(width * 0.265, height * 0.31);
	const none = { top: 0, right: 0, bottom: 0, left: 0 };
	const frame = plotFrame({
		width,
		height,
		margin: none,
		x: [1 - (0.57 * width) / unit, 1 + (0.43 * width) / unit],
		y: [-height / 2 / unit, height / 2 / unit],
	});
	const { x, y } = frame;
	const q = direction(degrees);
	const follow = (e: PointerEvent<HTMLElement>) => {
		const at = dataPoint(e, e.currentTarget, frame);
		const angle = (Math.atan2(at.y, at.x - 1) * 180) / Math.PI;
		turn(Math.round(angle + 360) % 360);
	};
	const press = usePress({
		down: () => true,
		drag: follow,
		up: follow,
		anyDirection: true,
	});
	return (
		<div
			className="relative cursor-crosshair touch-pan-y touch-pinch-zoom select-none overflow-hidden rounded-lg"
			{...press}
		>
			<Drawing
				width={width}
				height={height}
				label={`Circles where x squared plus y squared is constant. From p = (1, 0), the arrow points ${degrees} degrees counterclockwise from the positive x direction.`}
			>
				{[3, 2.5, 2, 1.5, 1, 0.5].map((r) => (
					<circle
						key={r}
						cx={x(0)}
						cy={y(0)}
						r={r * unit}
						fill={blue}
						fillOpacity={0.04}
						stroke={blue}
						strokeOpacity={r === 1 ? 0.65 : 0.22}
					/>
				))}
				<path
					d={`M0 ${y(0)}H${width}M${x(0)} 0V${height}`}
					stroke={rule}
					strokeDasharray="4 3"
				/>
				<circle cx={x(0)} cy={y(0)} r={3.4} fill={pencil} />
				<g
					transform={`translate(${x(1)} ${y(0)}) rotate(${-degrees})`}
					fill={primary}
				>
					<path d={`M0 0H${unit - 5}`} stroke={primary} strokeWidth={3} />
					<path d={`M${unit - 9} -6L${unit + 2} 0L${unit - 9} 6Z`} />
				</g>
				<Dot x={x(1)} y={y(0)} r={4.5} color={ink} />
				<MathLabel x={x(1)} y={y(0) + (q.y >= 0 ? 18 : -18)} color={ink} halo>
					{"\\mathbf{p}"}
				</MathLabel>
				<MathLabel
					x={x(1 + q.x) + 14 * q.x}
					y={y(q.y) - 14 * q.y}
					color={primary}
					halo
				>
					{"\\mathbf{q}"}
				</MathLabel>
			</Drawing>
		</div>
	);
}

/** The bowl cut along the arrow, with its tangent at the start. */
function Section({ degrees }: { degrees: number }) {
	const from = -0.38,
		to = 1.08,
		slope = slopeAt(degrees);
	const f = (t: number) => along(t, degrees);
	return (
		<Plot
			x={{ domain: [from, to], ticks: [0, 0.5, 1] }}
			y={{ domain: [-0.12, 4.5], ticks: [0, 1, 2, 3, 4] }}
			height={(width) => (width < 255 ? 161 : 230)}
			margin={{ top: 9, bottom: 29, left: 21 }}
			label={`Along the arrow, the function starts at 1 with a slope of ${fmt(slope, 2)}. After a step of 0.5 it is ${fmt(f(0.5), 2)}.`}
		>
			{({ x, y, top, bottom }) => (
				<>
					<path
						d={curvePath(from, to, x, (t) => y(f(t)), top, bottom)}
						fill="none"
						stroke={ink}
						strokeWidth={2.3}
					/>
					<path
						d={`M${x(from)} ${y(1 + from * slope)}L${x(0.52)} ${y(1 + 0.52 * slope)}`}
						stroke={primary}
						strokeWidth={2.4}
						strokeDasharray="5 3"
					/>
					<Dot x={x(0)} y={y(1)} r={5} />
					<MathLabel x={x(0.78)} y={y(f(0.78)) - 17} color={ink} halo>
						{"f(\\mathbf{p}+t\\mathbf{q})"}
					</MathLabel>
				</>
			)}
		</Plot>
	);
}

/** Figure 2: choose a direction at p, and read the slope in that direction. */
export function Direction() {
	const [degrees, setDegrees] = useState(START);
	const slope = slopeAt(degrees);
	const heading =
		"my-1.5 text-center text-xs text-muted-foreground @lg:text-sm";
	return (
		<FigureFrame
			number={2}
			title="Which way is downhill?"
			resetLabel="Reset direction"
			reset={() => setDegrees(START)}
			caption={caption(degrees, slope)}
			details={
				<Workings>
					<Equation>
						{
							"\\begin{aligned}f(x,y)&=x^2+y^2\\\\\\mathbf{p}&=(1,0)\\\\\\mathbf{q}&=(\\cos\\theta,\\sin\\theta)\\end{aligned}"
						}
					</Equation>
					<Equation>
						{
							"\\begin{aligned}f(\\mathbf{p}+t\\mathbf{q})&=(1+t\\cos\\theta)^2+(t\\sin\\theta)^2\\\\&=1+2t\\cos\\theta+t^2\\end{aligned}"
						}
					</Equation>
					<Equation>{`Df(\\mathbf{p})\\mathbf{q}=2\\cos ${degrees}^\\circ${about(slope, 2)}`}</Equation>
				</Workings>
			}
		>
			<Row>
				<Tex>{"f(x,y)=x^2+y^2"}</Tex>
				<Verdict>
					{slope === 0 ? "Level tangent" : slope < 0 ? "Downhill" : "Uphill"}
				</Verdict>
			</Row>
			<div className="grid gap-x-5 @lg:grid-cols-2">
				<div className="mx-auto w-full max-w-60 @lg:max-w-none">
					<div className={heading}>Choose a direction</div>
					<Canvas max={300}>
						{(width) => (
							<Compass width={width} degrees={degrees} turn={setDegrees} />
						)}
					</Canvas>
				</div>
				<div className="min-w-0">
					<div className={heading}>
						<MathText>Step length $t$ and function value</MathText>
					</div>
					<Section degrees={degrees} />
				</div>
			</div>
			<Row>
				<Legend compact items={[[primary, "Slope at the start", "dash"]]} />
				<Tex>{`Df(\\mathbf{p})\\mathbf{q}${about(slope, 2)}`}</Tex>
			</Row>
			<Controls>
				<Slider
					label="Direction"
					name="Direction in degrees"
					max={360}
					step={1}
					value={degrees}
					format={(v) => `${v}^\\circ`}
					onChange={setDegrees}
				/>
			</Controls>
			<Actions>
				<Button
					variant="flat-outline"
					className="h-11"
					onClick={() => setDegrees(90)}
				>
					Zero slope
				</Button>
				<Button className="h-11" onClick={() => setDegrees(180)}>
					Steepest descent
				</Button>
			</Actions>
		</FigureFrame>
	);
}
