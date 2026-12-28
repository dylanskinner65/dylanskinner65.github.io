import { useState } from "react";
import { Edge, Node } from "@/registry/convex/graph";
import { splitCost } from "@/registry/convex/model";
import { fmt } from "@/registry/convex/parts";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import {
	green,
	ink,
	paper,
	primary,
	purple,
	rule,
} from "@/registry/visualization/colors";
import { Options, Slider } from "@/registry/visualization/controls";
import { Canvas, Drawing } from "@/registry/visualization/drawing";
import { MathLabel as M } from "@/registry/visualization/plot-label";
import { Equation, Workings } from "@/registry/visualization/workings";

function Fork({ p, t }: { p: number; t: number }) {
	return (
		<Canvas max={574}>
			{(width) => {
				const sm = width < 420,
					h = sm ? 224 : 242,
					r = sm ? 17 : 21,
					mid = h / 2,
					left = r + 6,
					right = width - left,
					dx = sm ? width * 0.3 : width * 0.285,
					hi = 35,
					lo = h - 38;
				const B = [left, mid],
					F = [right, mid],
					D = [dx, lo],
					E = [width - dx, lo];
				const a = 1 - t;
				const w = 1.6 + 5 * a;
				return (
					<Drawing
						width={width}
						height={h}
						label={`Cost per edge. Send ${fmt(a, 3)} units on B to F for ${p} per unit, and ${fmt(t, 3)} on B to D to E to F for 9 per unit.`}
					>
						<path
							d={`M${left} ${mid - r - 3} V${hi + 24} Q${left} ${hi} ${left + 25} ${hi} H${right - 25} Q${right} ${hi} ${right} ${hi + 24} V${mid - r - 11}`}
							stroke={purple}
							fill="none"
							strokeWidth={w}
							strokeDasharray={a === 0 ? "5 4" : ""}
							opacity={a === 0 ? 0.5 : 1}
						/>
						<path d={`M${right} ${mid - r - 2}l-6 -11h12Z`} fill={purple} />
						<circle
							cx={width / 2}
							cy={hi}
							r={13}
							fill={paper}
							stroke={purple}
							strokeOpacity=".4"
						/>
						<M x={width / 2} y={hi} color={purple} size={16}>
							{p}
						</M>
						<M
							x={width / 2}
							y={hi + 35}
							color={purple}
							size={sm ? 14 : 16}
						>{`$${fmt(a, 3)}$ direct`}</M>
						<path
							d={`M${left + r + 5} ${mid} H${right - r - 5}`}
							stroke={rule}
							strokeDasharray="2 5"
						/>
						<rect
							x={width / 2 - 59}
							y={mid - 16}
							width={118}
							height={32}
							fill={paper}
						/>
						<M
							x={width / 2}
							y={mid}
							color={ink}
							size={sm ? 17 : 20}
						>{`${p + (p === 9 ? "=" : p < 9 ? "\\lt " : "\\gt ")}2+4+3`}</M>
						<M
							x={width / 2}
							y={lo - 32}
							color={primary}
							size={sm ? 14 : 16}
						>{`$${fmt(t, 3)}$ via $D,E$`}</M>
						{(
							[
								[B, D, 2],
								[D, E, 4],
								[E, F, 3],
							] as const
						).map(([a, b, n]) => (
							<Edge
								key={n}
								a={a}
								b={b}
								r={r}
								text={n}
								c={primary}
								small={sm}
								flow={8 * t}
								dashed={t === 0}
							/>
						))}
						{[B, D, E, F].map(([x, y], i) => (
							<Node key={"BDEF"[i]} {...{ x, y, r }} name={"BDEF"[i]} />
						))}
					</Drawing>
				);
			}}
		</Canvas>
	);
}
export function Tie() {
	const [p, price] = useState(9),
		[t, set] = useState(0.314);
	const total = splitCost(p, t),
		delta = total - Math.min(98, 89 + p);
	const note =
		p === 9
			? t !== 0.314
				? "The cost is still $98$! Both routes cost $9$ per unit, so every split is optimal. Try changing the direct price."
				: "CVXPY sent about $0.314$ units on the detour. Does that exact amount matter? Move the slider, then try changing the direct price."
			: (delta < 0.0001 ? "You found the minimum. " : "") +
				(p < 9
					? "Sending the unit directly saves $1$ compared with the detour."
					: "The detour now saves us $1$ per unit. The cheapest choice is to send the whole unit through $D$ and $E$.");
	return (
		<FigureFrame
			number={7}
			title="Why a fractional flow?"
			resetLabel="Reset the two routes"
			reset={() => {
				set(0.314);
				price(9);
			}}
			caption={note}
			details={
				<Workings>
					<p>
						Look at the last unit leaving <Tex>B</Tex>. Let <Tex>t</Tex> be the
						part we send through <Tex>D</Tex> and <Tex>E</Tex>. The other
						shipments already cost <Tex>89</Tex>.
					</p>
					<Equation>{`89+${p}(1-t)+9t=${p === 9 ? "98" : p === 8 ? "97+t" : "99-t"}`}</Equation>
					<p>
						In the original problem, CVXPY gave us <Tex>{"t\\approx0.314"}</Tex>
						. Both endpoints work, and so does every value in between.
					</p>
					<p>
						Can any other flow beat <Tex>98</Tex> at the original prices? Using
						the balance at each node, we can rewrite the full cost as
					</p>
					<Equation>{"116-x_{AB}-2x_{BC}+x_{BE}."}</Equation>
					<p>
						To see the substitution, let <Tex>{"a=x_{AB}"}</Tex>,{" "}
						<Tex>{"c=x_{BC}"}</Tex>, <Tex>{"d=x_{BD}"}</Tex> and{" "}
						<Tex>{"e=x_{BE}"}</Tex>. Balancing the nodes gives us
					</p>
					<Equation>{"x_{AD}=10-a,\\quad x_{CF}=c-2"}</Equation>
					<Equation>{"x_{BF}=1+a-c-d-e"}</Equation>
					<Equation>{"x_{DE}=7-a+d"}</Equation>
					<Equation>{"x_{EF}=11-a+d+e."}</Equation>
					<p>
						Multiply these amounts and the other four flows by their unit costs.
						The terms in <Tex>d</Tex> cancel.
					</p>
					<p>
						Each edge carries at most <Tex>6</Tex> and no flow is negative. So
						the best we could possibly do is
					</p>
					<Equation>{"116-6-2(6)+0=98."}</Equation>
				</Workings>
			}
		>
			<div className="sub">
				Two ways to send the last unit from <Tex>B</Tex> to <Tex>F</Tex>
			</div>
			<Fork p={p} t={t} />
			<div className="sum">
				{[
					["Fixed cost", "89", ink],
					["Direct", fmt(p * (1 - t), 3), purple],
					["Detour", fmt(9 * t, 3), primary],
					["Total cost", fmt(total, 3), delta < 0.00001 ? green : ink],
				].map(([name, val, col], i) => (
					<div key={name}>
						<span>{name}</span>
						<div style={{ color: col }}>
							<Tex>{val}</Tex>
						</div>
						{i > 0 && (
							<i>
								<Tex>{i === 3 ? "=" : "+"}</Tex>
							</i>
						)}
					</div>
				))}
			</div>
			<div className="rule">
				<Slider
					value={t}
					min={0}
					max={1}
					step={0.001}
					label="Via detour"
					onChange={set}
					format={(v) => v.toFixed(3)}
				/>
			</div>
			<div className="price">
				<span>Direct price per unit</span>
				<Options
					flush
					label="Direct price per unit"
					names={["$8$", "$9$", "$10$"]}
					active={p - 8}
					select={(i) => price(8 + i)}
				/>
			</div>
		</FigureFrame>
	);
}
