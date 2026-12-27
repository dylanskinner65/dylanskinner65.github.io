import { type PointerEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { action, fmt } from "@/registry/convex/parts";
import { FigureFrame } from "@/registry/figure-frame";
import { valleys } from "@/registry/optimization/model";
import { Tex } from "@/registry/tex";
import {
	green,
	ink,
	orange,
	paper,
	primary,
	purple,
	rose,
} from "@/registry/visualization/colors";
import { Options, Slider } from "@/registry/visualization/controls";
import { Canvas, Drawing } from "@/registry/visualization/drawing";
import { calm, usePress } from "@/registry/visualization/interaction";
import { math } from "@/registry/visualization/math-text";
import { MathLabel as M } from "@/registry/visualization/plot-label";
import { Equation, Workings } from "@/registry/visualization/workings";

const seq = <T,>(n: number, f: (i: number) => T) =>
	Array.from({ length: n }, (_, i) => f(i));
const ptsPath = (pts: number[][]) =>
	pts
		.map(([x, y], i) => `${(i ? "L" : "M") + x.toFixed(2)} ${y.toFixed(2)}`)
		.join(" ");
const atHeight = (b: boolean, x: number) => (b ? valleys(x, false) : x * x);
function Landscape({
	double: b,
	x,
	start,
	place,
	release,
}: {
	double: boolean;
	x: number;
	start: number;
	place: (v: number) => void;
	release: (v: number) => void;
}) {
	const col = b ? purple : primary,
		h = 177;
	const press = usePress({
		down: () => true,
		drag: (e) => pick(e),
		up: (e) => release(pick(e)),
	});
	function pick(e: PointerEvent<HTMLElement>) {
		const rect = e.currentTarget.getBoundingClientRect(),
			v =
				Math.round(
					Math.min(
						1.5,
						Math.max(
							-1.5,
							((e.clientX - rect.left - rect.width / 2) * 3.1) /
								(rect.width * 0.84),
						),
					) * 100,
				) / 100;
		place(v);
		return v;
	}
	return (
		<div
			{...press}
			style={{ touchAction: "pan-y pinch-zoom", cursor: "ew-resize" }}
		>
			<Canvas>
				{(w) => {
					const pos = (u: number, z = 0) => [
						w / 2 + (w * 0.84 * u) / 3.1 + z * w * 0.063,
						147 - atHeight(b, u) * 45 - z * 19 - z * z * 15,
					];
					const draw = (z: number, a = -1.52, d = 1.52) =>
						ptsPath(seq(97, (i) => pos(a + (i * (d - a)) / 96, z)));
					const [px, py] = pos(x);
					return (
						<Drawing
							width={w}
							height={h}
							label={`${b ? "Two valleys" : "One bowl"} at ${fmt(x)}, height ${fmt(atHeight(b, x))}`}
						>
							<path
								d={`${draw(1)} ${draw(-1, 1.52, -1.52).replace("M", "L")} Z`}
								fill={col}
								opacity=".065"
							/>
							{seq(15, (i) => (
								<path
									key={i}
									d={draw(i / 7 - 1)}
									fill="none"
									stroke={col}
									strokeOpacity=".28"
									strokeWidth={0.85}
								/>
							))}
							{seq(31, (i) => (
								<path
									key={i}
									d={ptsPath(
										seq(19, (j) => pos(((i - 15) * 1.52) / 15, j / 9 - 1)),
									)}
									fill="none"
									stroke={col}
									strokeOpacity=".27"
									strokeWidth={0.85}
								/>
							))}
							<path d={draw(0)} stroke={paper} fill="none" strokeWidth={5} />
							<path d={draw(0)} stroke={col} fill="none" strokeWidth={2.5} />
							{(b ? [-1, 1] : [0]).map((u) => (
								<circle
									key={u}
									cx={pos(u)[0]}
									cy={pos(u)[1]}
									r={4.5}
									fill={paper}
									stroke={u === 1 ? orange : green}
									strokeWidth={2}
								/>
							))}
							{Math.abs(start - x) > 0.05 && (
								<>
									<circle
										cx={pos(start)[0]}
										cy={pos(start)[1]}
										r="4.5"
										fill={paper}
										stroke={ink}
									/>
									<path
										d={draw(0, start, x)}
										stroke={ink}
										fill="none"
										strokeDasharray="3 4"
										strokeWidth={2}
									/>
								</>
							)}
							<circle cx={px} cy={py} r="14" fill={col} opacity=".19" />
							<circle
								cx={px}
								cy={py}
								r="7.5"
								stroke={paper}
								strokeWidth="2"
								fill={ink}
							/>
						</Drawing>
					);
				}}
			</Canvas>
		</div>
	);
}
function Chord({
	double: b,
	t,
	place,
}: {
	double: boolean;
	t: number;
	place: (v: number) => void;
}) {
	const press = usePress({ down: () => true, drag: pick, up: pick });
	function pick(e: PointerEvent<HTMLElement>) {
		const r = e.currentTarget.getBoundingClientRect();
		place(
			Math.max(0, Math.min(1, ((e.clientX - r.left) / r.width - 0.25) * 2)),
		);
	}
	return (
		<div
			{...press}
			style={{ touchAction: "pan-y pinch-zoom", cursor: "ew-resize" }}
		>
			<Canvas>
				{(w) => {
					const poly = b
						? [
								[0.08, 148],
								[0.08, 22],
								[0.36, 22],
								[0.36, 111],
								[0.64, 111],
								[0.64, 22],
								[0.92, 22],
								[0.92, 148],
							]
						: [
								[0.08, 148],
								[0.08, 22],
								[0.92, 22],
								[0.92, 148],
							];
					const x = w * (0.25 + t * 0.5),
						y = 55 + 82 * t,
						l = w * 0.36,
						hi = w * (0.25 + (0.5 * 56) / 82);
					return (
						<Drawing
							width={w}
							height={177}
							label={
								b
									? "The segment leaves the set at the notch."
									: "The entire segment stays inside this rectangle."
							}
						>
							<path
								d={`${ptsPath(poly.map(([u, v]) => [w * u, v]))}Z`}
								stroke={green}
								fill={green}
								fillOpacity={0.1}
								strokeWidth={1.8}
							/>
							<path
								d={ptsPath([
									[w * 0.25, 55],
									[w * 0.75, 137],
								])}
								stroke={green}
								strokeWidth={3}
							/>
							{b && (
								<>
									<path
										d={ptsPath([
											[l, 73.04],
											[hi, 111],
										])}
										stroke={paper}
										strokeWidth={5}
									/>
									<path
										d={ptsPath([
											[l, 73.04],
											[hi, 111],
										])}
										stroke={rose}
										strokeDasharray="5 4"
										strokeWidth={3}
									/>
								</>
							)}
							{(
								[
									[0.25 * w, 55, "x"],
									[0.75 * w, 137, "y"],
								] as const
							).map(([u, v, label]) => (
								<g key={label}>
									<circle cx={u} cy={v} r={5} fill={green} />
									<M x={u} y={v - 18} color={ink} size={17}>
										{label}
									</M>
								</g>
							))}
							<circle
								cx={x}
								cy={y}
								r={8}
								fill={b && x > l && x < hi ? rose : primary}
								stroke={paper}
								strokeWidth={2}
							/>
						</Drawing>
					);
				}}
			</Canvas>
		</div>
	);
}
export function Convexity() {
	const [kind, select] = useState(0),
		[start, setStart] = useState(1.45),
		[x, setPositions] = useState([1.45, 1.45]),
		[t, setFraction] = useState(0.5),
		[running, setRunning] = useState(false),
		[done, setDone] = useState(false),
		frame = useRef(0);
	function stop() {
		cancelAnimationFrame(frame.current);
		setRunning(false);
	}
	useEffect(() => () => cancelAnimationFrame(frame.current), []);
	function place(v: number) {
		stop();
		setStart(v);
		setPositions([v, v]);
		setDone(false);
	}
	function release(a: number) {
		place(a);
		setRunning(true);
		const goal = [0, a > 0.15 ? 1 : a < 0.15 ? -1 : 0.15],
			states = [[a, a]];
		for (let i = 0; i < 180; i++) {
			const [l, r] = states[i];
			states.push([l - 0.05 * 2 * l, r - 0.05 * (r * r - 1) * (4 * r - 0.6)]);
		}
		const stamp = performance.now();
		function play(now: number) {
			const i = Math.max(0, Math.min(180, Math.floor((now - stamp) / 11)));
			if (i >= 180 || calm()) {
				setPositions(goal);
				setDone(true);
				setRunning(false);
				return;
			}
			setPositions(states[i]);
			frame.current = requestAnimationFrame(play);
		}
		frame.current = requestAnimationFrame(play);
	}
	const outside = t > 0.22 && t < 56 / 82;
	return (
		<FigureFrame
			number={4}
			title="Can we get stuck?"
			resetLabel="Reset convexity"
			reset={() => {
				place(1.45);
				setFraction(0.5);
				select(0);
			}}
			caption={
				kind
					? `Both endpoints are in each set. ${outside ? "The point on the dashed part leaves the second set. One counterexample is enough." : "Move the point along the entire segment. Does it stay inside both sets?"}`
					: done
						? x[1] === 1
							? "We stopped at the bottom of the right valley, but the left one is lower. Try starting on the other side of the hill."
							: x[1] === -1
								? "Both found the lowest point this time. Start on the right and try again."
								: "The point on the hill has zero slope too. Start slightly to either side to see why that matters."
						: "Drag either point and let go. Both start at the same position. See where a series of small downhill steps takes each one."
			}
			details={
				<Workings>
					{kind ? (
						<>
							<Equation>{"z=(1-t)x+ty"}</Equation>
							<p>
								At <Tex>t=0</Tex> we’re at <Tex>x</Tex>. When <Tex>t=1</Tex>{" "}
								we’ve gone all the way to <Tex>y</Tex>. Convexity requires every
								point on every such segment to be in the set.
							</p>
						</>
					) : (
						<>
							<p>
								The highlighted curves are slices through the two surfaces.
								Along the slices we’re minimizing
							</p>
							<Equation>{"f(x)=x^2"}</Equation>
							<Equation>{"g(x)=(x^2-1)^2+0.2(2+3x-x^3)."}</Equation>
							<p>
								We subtract <Tex>0.05</Tex> times the derivative at each step.
								The second curve has a minimum at <Tex>x=-1</Tex> with value{" "}
								<Tex>0</Tex> and a higher local minimum at <Tex>x=1</Tex> with
								value <Tex>0.8</Tex>.
							</p>
						</>
					)}
				</Workings>
			}
		>
			<Options
				names={["Functions", "Feasible sets"]}
				active={kind}
				select={(n) => {
					stop();
					select(n);
				}}
				label="Explore convexity"
			/>
			<div className="comparison">
				{[false, true].map((b, i) => (
					<div key={b ? "valleys" : "bowl"}>
						<div className="smalltitle">
							<strong>{b ? "Nonconvex" : "Convex"}</strong>
							<span
								style={{
									color: kind
										? b && outside
											? rose
											: green
										: b
											? purple
											: primary,
								}}
							>
								{kind
									? b && outside
										? "Outside"
										: "Inside"
									: done
										? b
											? x[1] === 1
												? "Local minimum"
												: x[1] === 0.15
													? "Local maximum"
													: "Global minimum"
											: "Global minimum"
										: b
											? "Two valleys"
											: "One bowl"}
							</span>
						</div>
						{kind ? (
							<Chord double={b} t={t} place={setFraction} />
						) : (
							<Landscape
								double={b}
								x={x[i]}
								start={start}
								place={place}
								release={release}
							/>
						)}
					</div>
				))}
			</div>
			<div className="rule">
				{kind ? (
					<Slider
						name="Distance along segment"
						label={math("Along the segment $t$")}
						value={t}
						onChange={setFraction}
						min={0}
						max={1}
						step={0.01}
					/>
				) : (
					<Slider
						name="Starting position"
						label="Start both at"
						value={start}
						onChange={place}
						min={-1.5}
						max={1.5}
						step={0.01}
					/>
				)}
			</div>
			{!kind ? (
				<div className="actions">
					<Button
						variant="flat-outline"
						size="sm"
						className="h-11"
						onClick={() => release(start >= 0.15 ? -1.45 : 1.45)}
					>
						Other side
					</Button>
					{action(
						done ? "Run again" : "Go downhill",
						() => release(start),
						running,
					)}
				</div>
			) : (
				<div className="actions">
					{action("Try the midpoint", () => setFraction(0.5), t === 0.5)}
				</div>
			)}
		</FigureFrame>
	);
}
