import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FigureFrame } from "@/registry/figure-frame";
import {
	Axis,
	Curve,
	fixed,
	hat,
	line,
	mark,
	snap,
	theta,
	ticks,
	useTween,
} from "@/registry/mle/drawing";
import { L, slope } from "@/registry/mle/model";
import { Tex } from "@/registry/tex";
import {
	blue,
	green,
	orange,
	pencil,
	purple,
} from "@/registry/visualization/colors";
import { Options, Readouts, Slider } from "@/registry/visualization/controls";
import { DragHandle } from "@/registry/visualization/interaction";
import type { LegendItem } from "@/registry/visualization/legend";
import { Legend } from "@/registry/visualization/legend";
import { MathText } from "@/registry/visualization/math-text";
import { Plot } from "@/registry/visualization/plot";
import { MathLabel } from "@/registry/visualization/plot-label";
import { clamp, curvePath } from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";
export function Tangent() {
	const [t, set] = useState(0.4),
		[seek, run] = useState(false);
	const a = useTween(seek ? 1 : 0, 850);
	const v = seek ? (a === 1 ? 0.6 : t + (0.6 - t) * a) : t,
		fn = (u: number) => L(u, 3, 5),
		s = fn(v),
		m = slope(v);
	const update = (u: number) => {
		run(false);
		set(clamp(snap(u), 0.1, 0.9));
	};
	const tip =
		v === 0.6
			? "The tangent is horizontal. Move just a little to either side and the likelihood decreases."
			: m > 0
				? "The slope is positive. Try increasing $\\theta$ a little."
				: "The slope is negative. Try decreasing $\\theta$ a little.";
	return (
		<FigureFrame
			number={3}
			title="Where does the slope change sign?"
			resetLabel="Reset the slope"
			reset={() => update(0.4)}
			caption={tip}
			details={
				<Workings>
					<p>For our five tosses, the product rule gives us</p>
					<Equation>{"L'(\\theta)=\\theta^2(1-\\theta)(3-5\\theta)."}</Equation>
					<p>Between zero and one, only the last factor changes sign.</p>
				</Workings>
			}
		>
			<Legend
				items={[
					[blue, "Likelihood"],
					[orange, "Tangent"],
				]}
			/>
			<Plot
				x={{ domain: [0, 1], ticks }}
				y={{ domain: [0, 0.04], ticks: [0, 0.01, 0.02, 0.03, 0.04] }}
				label={`Likelihood at ${fixed(v)} with slope ${fixed(m, 4)}`}
				margin={{ top: 16, left: 43, bottom: 27, right: 16 }}
				height={[211, 255]}
				pick={({ x }) => update(x)}
				overlay={(frame) => (
					<DragHandle
						name="Point of tangency"
						frame={frame}
						axis="x"
						at={{ x: v, y: s }}
						color={orange}
						min={0.1}
						max={0.9}
						step={0.01}
						onChange={update}
					/>
				)}
			>
				{(fr) => {
					const { x, y, bottom } = fr;
					const lo = Math.max(
							-v,
							-0.17,
							m > 0 ? -s / m : m < 0 ? (0.04 - s) / m : -1,
						),
						hi = Math.min(
							1 - v,
							0.17,
							m < 0 ? -s / m : m > 0 ? (0.04 - s) / m : 1,
						);
					return (
						<>
							<Curve frame={fr} fn={fn} c={blue} />
							{line(x(v), y(s), bottom, orange)}
							<path
								d={
									"M" +
									x(v + lo) +
									" " +
									y(s + m * lo) +
									"L" +
									x(v + hi) +
									" " +
									y(s + m * hi)
								}
								stroke={orange}
								strokeWidth={2.8}
								strokeLinecap="round"
							/>
						</>
					);
				}}
			</Plot>
			<Readouts
				items={[
					[String.raw`Likelihood $L(\theta)$`, fixed(s, 5), blue],
					[String.raw`Slope $L'(\theta)$`, fixed(m, 4), orange],
				]}
			/>
			<Slider
				name="Probability of heads"
				label={
					<span>
						Probability of heads <Tex>{theta}</Tex>
					</span>
				}
				min={0.1}
				max={0.9}
				step={0.01}
				value={+v.toFixed(2)}
				onChange={update}
			/>
			<div className="mt-2 flex items-center justify-between gap-2 border-t pt-2">
				<span className="text-muted-foreground text-xs @lg:text-sm leading-normal">
					Drag the point along the curve.
				</span>
				<Button
					variant="flat-outline"
					className="h-11"
					onClick={() => (v === 0.6 ? update(0.8) : run(true))}
				>
					{v === 0.6 ? "Try the right side" : "Find the peak"}
				</Button>
			</div>
		</FigureFrame>
	);
}
export function Logs() {
	const [guess, change] = useState(0.5);
	const update = (x: number) => change(clamp(snap(x), 0.01, 0.99));
	const likelihood = (t: number) => L(t, 3, 5),
		log = (t: number) => Math.log(likelihood(t));
	const p = 0.6,
		same = guess === p;
	const plotCurve = (isLog: boolean) => {
		const color = isLog ? purple : blue,
			fn = isLog ? log : likelihood,
			label = isLog ? "Log-likelihood" : "Likelihood",
			yRange: readonly [number, number] = isLog ? [-15, -2] : [0, 0.04],
			v = fn(guess),
			tiny = !isLog && v > 0 && v < 0.00001,
			value = tiny ? "0.00001" : fixed(v, isLog ? 3 : 5),
			max = fn(0.6);
		return (
			<div className="mt-2">
				<div className="flex items-center justify-between gap-1 font-medium text-muted-foreground text-xs @lg:text-sm min-h-7">
					<span style={{ color }}>{label}</span>
					<span className="text-base" style={{ color }}>
						<Tex>
							{`${isLog ? "\\ell" : "L"}(${fixed(guess)})${tiny ? "<" : "="}${value}`}
						</Tex>
					</span>
				</div>
				<Plot
					x={{ domain: [0, 1], ticks: isLog ? ticks : [] }}
					y={{
						domain: yRange,
						ticks: isLog ? [-15, -12, -9, -6, -3] : [0, 0.02, 0.04],
					}}
					label={`${label} at ${fixed(guess)} is ${tiny ? "less than " : ""}${value}. Maximum at 0.60.`}
					margin={{ top: 11, bottom: isLog ? 27 : 11, left: 39, right: 17 }}
					height={isLog ? [153, 177] : [137, 161]}
					pick={({ x }) => update(x)}
					overlay={(frame) => (
						<DragHandle
							name={`Inspect ${label.toLowerCase()}`}
							frame={frame}
							axis="x"
							at={{ x: guess, y: v }}
							color={orange}
							min={0.01}
							max={0.99}
							step={0.01}
							onChange={update}
						/>
					)}
				>
					{(fr) => {
						const { x, y, top, bottom } = fr;
						return (
							<>
								<Curve frame={fr} fn={fn} c={color} shade={!isLog} />
								{line(x(0.6), top, bottom, green)}
								{mark(x(0.6), y(max), green, 5.7)}
								<path
									d={`M${x(guess)} ${top}V${bottom}`}
									stroke={orange}
									strokeWidth={1.5}
									opacity={0.85}
								/>
							</>
						);
					}}
				</Plot>
			</div>
		);
	};
	return (
		<FigureFrame
			number={4}
			title="Does the peak move?"
			resetLabel="Reset both curves"
			reset={() => change(0.5)}
			caption={
				same
					? "Both curves reach their maximum at $" +
						hat +
						"=0.60$. The logarithm changes the scale and preserves the order of the likelihoods."
					: "Both curves rise together as you drag toward the dashed line. They peak at $" +
						hat +
						"=0.60$, even though the curves look different."
			}
			details={
				<Workings>
					<p>
						For <Tex>3</Tex> heads and <Tex>2</Tex> tails, the logarithm turns
						the product into a sum.
					</p>
					<Equation>{`L(${theta})=${theta}^3(1-${theta})^2`}</Equation>
					<Equation>
						{"\\ell(" +
							theta +
							")=3\\log " +
							theta +
							"+2\\log(1-" +
							theta +
							")"}
					</Equation>
					<p>
						At either endpoint, the likelihood is zero and the log-likelihood
						tends to negative infinity. The slider stops just inside each end.
					</p>
				</Workings>
			}
		>
			<div className="flex items-center justify-between gap-1">
				<span className="text-muted-foreground text-xs @lg:text-sm leading-normal">
					<Tex>3</Tex> heads · <Tex>2</Tex> tails
				</span>
				<Legend
					compact
					items={[
						[orange, "Guess", "ring"],
						[green, "Peak", "dash"],
					]}
				/>
			</div>
			{plotCurve(false)}
			{plotCurve(true)}
			<div className="mt-1 border-t">
				<Slider
					name="Probability of heads"
					label={
						<span>
							Probability of heads <Tex>{theta}</Tex>
						</span>
					}
					min={0.01}
					max={0.99}
					step={0.01}
					value={guess}
					onChange={update}
				/>
			</div>
			<div className="mt-2 flex items-center justify-between gap-2 border-t pt-2">
				<span className="text-muted-foreground text-xs @lg:text-sm leading-normal">
					Drag either dot.
				</span>
				<Button
					className="h-11"
					size="sm"
					variant="flat-outline"
					onClick={() => change(same ? 0.5 : 0.6)}
				>
					{same ? "Move off peak" : "Go to peak"}
				</Button>
			</div>
		</FigureFrame>
	);
}
export function Sample() {
	const [guess, setGuess] = useState(0.5),
		[i, set] = useState(0);
	const n = [5, 20, 100][i],
		h = n * 0.6,
		p = 0.6,
		ratio = (t: number) => L(t, h, n) / L(p, h, n),
		value = ratio(guess),
		initial = L(guess, 3, 5) / L(p, 3, 5),
		tiny = value > 0 && value < 0.0001,
		won = guess === p;
	const update = (v: number) => setGuess(snap(v));
	const message = won
		? "Every sample has the same fraction of heads. The peak stays at $0.60$, even as the curve narrows."
		: i === 0
			? "Now keep your guess fixed and switch to $100$ tosses. Will the curve get wider or narrower?"
			: "The peak stays at $0.60$. At your guess of $" +
				fixed(guess) +
				"$, relative likelihood " +
				(guess === 0 || guess === 1
					? "is zero in both samples."
					: initial < 0.001
						? "is already below $0.001$ with $5$ tosses and falls even further."
						: "drops from $" +
							fixed(initial, 3) +
							"$ to $" +
							(value < 0.001 ? "<0.001" : fixed(value, 3)) +
							"$.");
	return (
		<FigureFrame
			number={5}
			title="What if we toss more?"
			resetLabel="Reset the guess and sample"
			reset={() => {
				set(0);
				setGuess(0.5);
			}}
			caption={message}
			details={
				<Workings>
					<p>
						Divide the likelihood at your guess by the largest likelihood for
						this sample. The ratio reaches <Tex>1</Tex> at the best guess.
					</p>
					<Equation>{`R(${theta})=\\frac{L(${theta})}{L(${hat})}`}</Equation>
					<p>
						The fraction of heads is the same in every sample. Only the amount
						of evidence changes.
					</p>
				</Workings>
			}
		>
			<div className="flex justify-between items-center gap-2 font-medium mb-1">
				<span>
					<Tex>{h}</Tex> heads in <Tex>{n}</Tex> tosses
				</span>
				<span className="text-muted-foreground text-xs @lg:text-sm leading-normal">
					Drag the dot
				</span>
			</div>
			<Legend
				renderLabel={(label) => <MathText>{label}</MathText>}
				items={[
					[blue, `$${n}$ tosses`],
					...(i ? [[pencil, "$5$ tosses", "dash"] as LegendItem] : []),
					[orange, "Your guess", "ring"],
				]}
			/>
			<div className="flex items-center justify-between gap-1 font-medium text-muted-foreground text-xs @lg:text-sm min-h-7">
				Relative likelihood
			</div>
			<Plot
				label={
					"Relative likelihood, " +
					h +
					" heads in " +
					n +
					" tosses. Your guess " +
					fixed(guess) +
					" gives " +
					(tiny ? "less than 0.0001" : fixed(value, 4))
				}
				x={{ domain: [0, 1], ticks }}
				y={{ domain: [0, 1.04], ticks: [0, 0.25, 0.5, 0.75, 1] }}
				margin={{ top: 31, left: 37, bottom: 26, right: 17 }}
				height={[212, 260]}
				pick={({ x }) => update(x)}
				overlay={(frame) => (
					<DragHandle
						name="Guess for probability of heads"
						frame={frame}
						axis="x"
						at={{ x: guess, y: value }}
						color={orange}
						min={0}
						max={1}
						step={0.01}
						onChange={update}
					/>
				)}
			>
				{(fr) => {
					const { x, y, bottom } = fr;
					return (
						<>
							{i > 0 && (
								<path
									d={curvePath(
										0,
										1,
										x,
										(t) => y(L(t, 3, 5) / L(0.6, 3, 5)),
										0,
										bottom + 0.1,
									)}
									fill="none"
									strokeDasharray="5 4"
									stroke={pencil}
									strokeWidth={1.65}
								/>
							)}
							<Curve frame={fr} fn={ratio} c={blue} />
							{line(x(guess), y(value), bottom, orange)}
							{
								<>
									{line(x(p), y(1), bottom, green)}
									{mark(x(p), y(1), green)}
									<MathLabel x={x(p)} y={y(1) - 19} size={15} color={green}>
										{`${hat}=0.60`}
									</MathLabel>
								</>
							}
						</>
					);
				}}
			</Plot>
			<Axis />
			<Readouts
				items={[
					[String.raw`Your guess $\theta$`, fixed(guess), orange],
					["Relative likelihood", tiny ? "<0.0001" : fixed(value, 4), blue],
				]}
			/>
			<div className="flex items-center justify-between gap-2 border-t pt-2 mt-2">
				<span className="text-muted-foreground text-xs @lg:text-sm leading-normal">
					Tosses
				</span>
				<Options
					label="Number of tosses"
					names={["$5$", "$20$", "$100$"]}
					flush
					active={i}
					select={set}
				/>
			</div>
			<div className="mt-2 flex items-center justify-between gap-2 border-t pt-2">
				<span className="text-muted-foreground text-xs @lg:text-sm leading-normal">
					Keep the fraction of heads fixed.
				</span>
				<Button
					size="sm"
					variant="flat-outline"
					className="h-11"
					onClick={() => setGuess(won ? 0.5 : p)}
				>
					{won ? "Try another guess" : "Go to peak"}
				</Button>
			</div>
		</FigureFrame>
	);
}
