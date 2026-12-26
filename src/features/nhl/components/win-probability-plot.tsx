import type { ReactNode } from "react";
import {
	type forecastPath,
	goalOffset,
	type timeline,
} from "@/features/nhl/utils/timeline";
import { Grid, Ticks } from "@/registry/visualization/axis";
import { ink, primary } from "@/registry/visualization/colors";
import { Clip, Drawing, Label } from "@/registry/visualization/drawing";
import {
	type Frame,
	plotFrame,
	type Size,
} from "@/registry/visualization/scale";

type Timeline = ReturnType<typeof timeline>;
type Point = Timeline["points"][number];

/** The card's @lg and @md container breakpoints. */
const LARGE = 512;
const MEDIUM = 448;
export const isPhoneTimeline = (width: number, isTimeline: boolean) =>
	isTimeline && width < LARGE;

/** Both axes run from 0 to 100, and y runs down from the away team's end. */
export function probabilityFrame(
	{ width, height }: Size,
	isTimeline: boolean,
	offScale: boolean,
) {
	const phone = isPhoneTimeline(width, isTimeline);
	const wide = width >= (isTimeline ? LARGE : MEDIUM);
	return plotFrame({
		width,
		height,
		x: [0, 100],
		y: [100, 0],
		margin: phone
			? { top: 12, right: 40, bottom: offScale ? 48 : 32, left: 4 }
			: {
					top: 18,
					right: wide ? 14 : 10,
					bottom: offScale ? 52 : 36,
					left: wide ? 52 : 40,
				},
	});
}

/** Goals without an estimate sit in a row below the scale. */
const markY = (frame: Frame, y: number | null) =>
	y == null ? frame.bottom + goalOffset : frame.y(y);

function Axes({
	frame,
	away,
	home,
	periods,
	offScale,
	phone,
}: {
	frame: Frame;
	away: string;
	home: string;
	periods: Timeline["periods"];
	offScale: boolean;
	phone: boolean;
}) {
	const { left, right, bottom, width, x, y } = frame;
	return (
		<>
			<Grid
				frame={frame}
				x={periods.slice(1).map(({ start }) => start)}
				y={[0, 25, 50, 75, 100]}
				baseline={50}
			/>
			{phone ? (
				// The team rows above and below name each end, so both ends are 100%.
				<>
					<Ticks
						frame={frame}
						y={[0, 100]}
						formatY={() => "100%"}
						side="right"
					/>
					<Label x={width} y={y(50)} size={12} weight={600} anchor="end">
						50%
					</Label>
				</>
			) : (
				<>
					<Ticks
						frame={frame}
						y={[25, 50, 75]}
						formatY={(v) => `${100 - v}%`}
						mono
					/>
					{[away, home].map((team, i) => (
						<Label
							key={team}
							x={left - 8}
							y={y(i * 100)}
							size={12}
							weight={600}
							anchor="end"
							color={i ? "var(--home)" : "var(--away)"}
						>
							{team}
						</Label>
					))}
				</>
			)}
			{periods.map(({ start, width: share, label }, i) => (
				<Label
					key={label}
					x={x(start + share / 2)}
					y={bottom + (offScale ? 36 : 16)}
					size={12}
				>
					{i < 3
						? `${["1st", "2nd", "3rd"][i]}${right - left > 380 && periods.length <= 5 ? " period" : ""}`
						: label}
				</Label>
			))}
		</>
	);
}

/** The path is in percentages. Only its shape scales, never its stroke. */
function StepLine({
	frame,
	curve,
}: {
	frame: Frame;
	curve: NonNullable<ReturnType<typeof forecastPath>>;
}) {
	const { left, right, top, bottom, y } = frame;
	const scale = `translate(${left} ${top}) scale(${(right - left) / 100} ${(bottom - top) / 100})`;
	// Leave room for half the stroke at the ends of the scale.
	const room = { ...frame, left: left - 4, right: right + 4 };
	return (
		<>
			{(["away", "home"] as const).map((side) => (
				<g key={side} style={{ color: `var(--${side})` }}>
					<Clip
						frame={
							side === "away"
								? { ...room, top: top - 4, bottom: y(50) }
								: { ...room, top: y(50), bottom: bottom + 4 }
						}
					>
						<path
							d={curve.area}
							transform={scale}
							fill="currentColor"
							fillOpacity=".18"
						/>
						<path
							d={curve.path}
							transform={scale}
							fill="none"
							stroke="currentColor"
							strokeWidth="3"
							strokeLinejoin="round"
							strokeLinecap="round"
							vectorEffect="non-scaling-stroke"
						/>
					</Clip>
				</g>
			))}
		</>
	);
}

/** A dot, or a diamond for the goal that decided the game. */
function GoalMark({
	x,
	y,
	r,
	diamond,
	color,
}: {
	x: number;
	y: number;
	r: number;
	diamond: boolean;
	color: string;
}) {
	const ring = { fill: color, stroke: "var(--card)", strokeWidth: 2 };
	return diamond ? (
		<rect
			x={-r}
			y={-r}
			width={2 * r}
			height={2 * r}
			transform={`translate(${x} ${y}) rotate(45)`}
			{...ring}
		/>
	) : (
		<circle cx={x} cy={y} r={r} {...ring} />
	);
}

const teamColor = ({ play }: Point, other: string) =>
	play.event_type === "GOAL" && play.owner ? `var(--${play.owner})` : other;

export function WinProbabilityPlot({
	frame,
	label,
	away,
	home,
	periods,
	goals,
	curve,
	selected,
	offScale,
	phone,
	note,
}: {
	frame: Frame;
	label: string;
	away: string;
	home: string;
	periods: Timeline["periods"];
	goals: Point[];
	curve: ReturnType<typeof forecastPath>;
	selected: Point | null;
	offScale: boolean;
	phone: boolean;
	/** HTML placed over the drawing. */
	note?: ReactNode;
}) {
	const x = selected && frame.x(selected.x);
	return (
		<>
			<Drawing width={frame.width} height={frame.height} label={label}>
				<Axes {...{ frame, away, home, periods, offScale, phone }} />
				{curve && <StepLine frame={frame} curve={curve} />}
				{goals.map((goal) => (
					<GoalMark
						key={goal.play.eventId}
						x={frame.x(goal.x)}
						y={markY(frame, goal.y)}
						r={5}
						diamond={goal.winningGoal}
						color={teamColor(goal, ink)}
					/>
				))}
				{selected && x !== null && (
					<>
						<path
							d={`M${x} ${frame.top - 4}V${frame.bottom + 4}`}
							stroke={primary}
							strokeWidth={2}
							strokeDasharray="5 4"
						/>
						{(selected.y != null || selected.play.event_type === "GOAL") && (
							<>
								<circle
									cx={x}
									cy={markY(frame, selected.y)}
									r={9}
									fill="var(--card)"
									stroke={primary}
									strokeWidth={2}
								/>
								<GoalMark
									x={x}
									y={markY(frame, selected.y)}
									r={selected.winningGoal ? 5 : 7}
									diamond={selected.winningGoal}
									color={teamColor(selected, primary)}
								/>
							</>
						)}
					</>
				)}
			</Drawing>
			{note}
		</>
	);
}
