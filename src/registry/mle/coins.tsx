import { Shuffle } from "lucide-react";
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
	theta,
	ticks,
	useTween,
} from "@/registry/mle/drawing";
import { L, original } from "@/registry/mle/model";
import { Tex } from "@/registry/tex";
import { blue, green, orange, purple } from "@/registry/visualization/colors";
import { MathText } from "@/registry/visualization/math-text";
import { Plot } from "@/registry/visualization/plot";
import { MathLabel } from "@/registry/visualization/plot-label";
import { clamp } from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";
import "@/registry/mle/coins.css";

const fair = blue,
	loaded = purple;

// The identity of a toss is its position, even after its outcome changes.
const positions = [1, 2, 3, 4, 5];
function Coin({ head }: { head: number }) {
	return (
		<span
			aria-hidden="true"
			className="mle-coin"
			data-tail={!head}
			style={{ color: head ? blue : orange }}
		>
			{head ? "H" : "T"}
		</span>
	);
}
function Row({
	n = 5,
	coins = original,
	edit,
}: {
	n?: number;
	coins?: number[];
	edit?: (coins: number[]) => void;
}) {
	return (
		<div className="mle-tosses">
			{positions.map((toss) => {
				const i = toss - 1;
				const outcome = i >= n ? "Unrevealed" : coins[i] ? "heads" : "tails";
				// Both wrappers center the same fixed-size coin face.
				return edit ? (
					<Button
						key={toss}
						variant="ghost"
						size="icon"
						className="size-full"
						aria-label={`Toss ${toss}, ${outcome}. Flip this coin`}
						onClick={() => edit(coins.map((v, j) => (j === i ? 1 - v : v)))}
					>
						<Coin head={coins[i]} />
					</Button>
				) : (
					<span key={toss}>
						{i < n ? (
							<Coin head={coins[i]} />
						) : (
							<span className="mle-blank" aria-hidden="true">
								{i === n ? "?" : ""}
							</span>
						)}
						<span className="sr-only">
							Toss {toss}, {outcome}
						</span>
					</span>
				);
			})}
		</div>
	);
}
export function Compare() {
	const [n, set] = useState(2),
		[choice, choose] = useState<number | null>(null);
	const h = original.slice(0, n).reduce((a, b) => a + b);
	const start = n === 2,
		end = n === 5;
	const caption = start
		? "Two heads in a row are more than three times as likely with the $90\\%$ coin. Is that lead big enough to survive a tail?"
		: n === 3
			? (choice === 0 ? "You called it. " : "") +
				"For a tail, multiply the fair coin’s score by $0.5$ and the other coin’s by just $0.1$. That one toss reverses the ranking."
			: n === 4
				? "Another head puts the $90\\%$ coin back in front. The fair coin’s likelihood fell by half. The other fell by only a tenth."
				: "The fair coin makes these five tosses more likely. Could a third coin make the same five tosses even more likely?";
	return (
		<FigureFrame
			number={1}
			title="Which coin fits the evidence?"
			resetLabel="Start with two tosses"
			reset={() => {
				set(2);
				choose(null);
			}}
			caption={caption}
			details={
				<Workings>
					<p>
						For independent tosses, multiply the chance of each outcome. Heads
						contributes <Tex>{theta}</Tex>, tails contributes{" "}
						<Tex>{`1-${theta}`}</Tex>.
					</p>
					{[0.5, 0.9].map((t) => (
						<Equation key={t}>
							{"L(" +
								fixed(t, 1) +
								")=" +
								fixed(t, 1) +
								"^" +
								h +
								(n === h
									? ""
									: "\\cdot " +
										fixed(1 - t, 1) +
										(n - h === 1 ? "" : `^${n - h}`)) +
								"=" +
								String(+L(t, h, n).toFixed(5))}
						</Equation>
					))}
				</Workings>
			}
		>
			<div className="text-sm leading-relaxed">
				One coin is fair. The other lands heads <Tex>{"90\\%"}</Tex> of the
				time. We pick one and keep tossing it.
			</div>
			<Row n={n} />
			<div className="flex items-center justify-between gap-2 text-xs @lg:text-sm text-muted-foreground border-b py-2">
				<span>Chance of heads</span>
				<span>Chance of this sequence</span>
			</div>
			{[0.5, 0.9].map((t, i) => {
				const v = L(t, h, n),
					c = i ? loaded : fair;
				return (
					<div key={t} className="my-3 font-medium @max-xs:text-xs">
						<div className="flex items-center justify-between mb-1">
							<span style={{ color: c }}>
								<Tex>{`${i ? "90" : "50"}\\%`}</Tex> coin
							</span>
							<span className="text-muted-foreground text-xs @lg:text-sm">
								{n > 2 && (
									<Tex>
										{String(+L(t, h - original[n - 1], n - 1).toFixed(5)) +
											"\\times " +
											fixed(original[n - 1] ? t : 1 - t, 1) +
											"="}
									</Tex>
								)}{" "}
								<span style={{ color: c }}>
									<Tex>{String(+v.toFixed(5))}</Tex>
								</span>
							</span>
						</div>
						<div className="h-3 rounded-sm overflow-hidden bg-muted">
							<div
								className="h-full rounded-sm motion-safe:transition-[width] motion-safe:duration-500"
								style={{ background: c, width: `${v * 100}%` }}
							/>
						</div>
					</div>
				);
			})}
			<div className="mt-3 pt-3 border-t">
				<p className="text-sm leading-relaxed font-medium">
					{start
						? "Suppose the next toss is tails. Which coin would make that sequence more likely?"
						: n === 3
							? "The fair coin takes the lead. What if the next toss is heads?"
							: n === 4
								? "One toss left. What would another tail do?"
								: "Which coin could beat them both?"}
				</p>
				<div className="flex gap-2 mt-3">
					{start ? (
						[0.5, 0.9].map((t, i) => (
							<Button
								key={t}
								aria-label={`${t * 100}% coin`}
								variant="flat-outline"
								className="h-11 flex-1"
								onClick={() => {
									choose(i);
									set(3);
								}}
							>
								<span style={{ color: i ? loaded : fair }}>
									<Tex>{`${100 * t}\\%`}</Tex> coin
								</span>
							</Button>
						))
					) : (
						<>
							<Button
								variant="flat-outline"
								className="h-11"
								onClick={() => set(n - 1)}
							>
								Back
							</Button>
							<Button
								className="h-11 flex-1"
								onClick={() => (end ? set(2) : set(n + 1))}
							>
								{end ? "Start over" : "Reveal next toss"}
							</Button>
						</>
					)}
				</div>
			</div>
		</FigureFrame>
	);
}

export function Coins() {
	const [shown, reveal] = useState(false),
		r = useTween(+shown, 1100);

	const [coins, set] = useState(original);
	const h = coins.reduce((a, b) => a + b),
		p = h / 5,
		peak = L(p, h, 5),
		step = peak === 1 ? 0.25 : peak > 0.04 ? 0.025 : 0.01;
	const label =
		h === 0 || h === 5
			? "The peak is on the boundary. A coin that always lands " +
				(h ? "heads" : "tails") +
				" makes this exact sequence certain."
			: "With $" +
				h +
				"$ " +
				(h === 1 ? "head" : "heads") +
				" in $5$ tosses, the curve peaks at $" +
				fixed(p) +
				"$. Change one toss and watch the peak move. The order of the tosses makes no difference.";
	return (
		<FigureFrame
			title="Try every possible coin"
			resetLabel="Reset the tosses"
			reset={() => {
				set(original);
				reveal(false);
			}}
			number={2}
			caption={
				shown
					? label
					: "Each bar is one coin from the last example. The height tells us how likely this exact sequence is for that coin. Where would you put a coin that fits even better?"
			}
			details={
				<Workings>
					<p>
						Each head contributes <Tex>{theta}</Tex> and each tail contributes{" "}
						<Tex>{`1-${theta}`}</Tex>. Multiply the five factors to get the
						likelihood of this exact sequence.
					</p>
					<Equation>
						{"L(" +
							theta +
							")=" +
							(h === 0 ? "" : theta + (h === 1 ? "" : `^${h}`)) +
							(h === 5 ? "" : `(1-${theta})${h === 4 ? "" : `^${5 - h}`}`)}
					</Equation>
					<Equation>{`${hat}=\\frac{${h}}{5}=${fixed(p)}`}</Equation>
				</Workings>
			}
		>
			<Row coins={coins} edit={shown ? set : undefined} />
			<div className="flex items-center justify-between gap-1 min-h-11">
				<span className="text-muted-foreground text-xs @lg:text-sm leading-normal">
					{shown ? "Tap a coin to flip it" : "Same tosses, two coins"}
				</span>
				{shown && (
					<Button
						variant="ghost"
						size="sm"
						className="h-11"
						onClick={() => set(coins.map(() => Math.round(Math.random())))}
					>
						<Shuffle size={15} />
						Toss again
					</Button>
				)}
			</div>
			<div className="flex items-center justify-between gap-1 font-medium text-muted-foreground text-xs @lg:text-sm min-h-7">
				<span>
					Likelihood <Tex>{`L(${theta})`}</Tex>
				</span>
				<span>
					<Tex>{h}</Tex> {h === 1 ? "head" : "heads"} · <Tex>{5 - h}</Tex>{" "}
					{h === 4 ? "tail" : "tails"}
				</span>
			</div>
			<Plot
				label={
					shown
						? `Likelihood of the five tosses, highest at ${fixed(p)}`
						: `Likelihood of the five tosses: ${fixed(L(0.5, h, 5), 5)} for the 50 percent heads coin and ${fixed(L(0.9, h, 5), 5)} for the 90 percent heads coin.`
				}
				x={{
					domain: [0, 1],
					ticks: shown ? ticks : [0, 0.25, 0.5, 0.75, 0.9, 1],
				}}
				y={{
					domain: [0, 4 * step],
					ticks: [0, 1, 2, 3, 4].map((i) => i * step),
					format: (v) => (v === 0 ? "0" : String(+v.toFixed(3))),
				}}
				margin={{ top: 34, left: 44, bottom: 26, right: 16 }}
				height={[199, 232]}
			>
				{(fr) => {
					const { x, y, bottom, right, left } = fr,
						X = x(p),
						Y = y(peak);
					return (
						<>
							{shown && r > 0.32 && (
								<g className="mle-sweep">
									<Curve frame={fr} fn={(t) => L(t, h, 5)} c={blue} />
								</g>
							)}
							{[0.5, 0.9].map((t, i) => {
								const c = i ? loaded : blue,
									k = L(t, h, 5),
									a = x(t),
									b = y(k);
								return (
									<g key={t}>
										<path
											stroke={c}
											strokeWidth={1.5 + (1 - r) * 22}
											opacity={0.66}
											strokeDasharray={r === 1 ? "4 4" : undefined}
											d={`M${a} ${bottom}V${b}`}
										/>
										{mark(a, b, c, 5.5)}
										{!shown && (
											<MathLabel
												size={14}
												x={clamp(a, left + 26, right - 24)}
												y={b - 19}
												color={c}
											>
												{fixed(k, 5)}
											</MathLabel>
										)}
									</g>
								);
							})}
							{shown &&
								r < 1 &&
								Array.from({ length: 41 }, (_, i) => {
									const t = i / 40;
									return (
										<g
											key={t}
											opacity={
												clamp(4 * r - 1, 0, 1) * Math.min(1, (1 - r) * 4) * 0.7
											}
										>
											{mark(x(t), y(L(t, h, 5)), blue, 3.7)}
										</g>
									);
								})}
							{shown && r > 0.98 && (
								<>
									{line(X, Y, bottom, green)}
									{mark(X, Y, green, 6)}
									<MathLabel
										x={clamp(X, left + 35, right - 35)}
										y={Y - 20}
										color={green}
										size={16}
										halo
									>
										{`${hat}=${fixed(p)}`}
									</MathLabel>
								</>
							)}
						</>
					);
				}}
			</Plot>
			<Axis />
			<div className="flex justify-center gap-2 mt-3">
				<Button
					variant={shown ? "flat-outline" : "default"}
					className="h-11"
					onClick={() => {
						if (shown) set(original);
						reveal(!shown);
					}}
				>
					{shown ? "Start over" : "Reveal the curve"}
				</Button>
				{shown && (
					<Button className="h-11" onClick={() => set([1, 1, 1, 1, 1])}>
						All heads
					</Button>
				)}
			</div>
		</FigureFrame>
	);
}
// Swap the third and fourth factors along opposite arcs, keeping tosses fixed.
const shifts = [0, 0, 1, -1, 0];
export function Factors() {
	const [stage, next] = useState(0),
		mix = useTween(stage > 1 ? 1 : 0, 820);
	const labels = [
		"Write the factors",
		"Group like terms",
		"Simplify",
		"Start over",
	];
	const notes = [
		"Each toss contributes one factor.",
		"A head contributes $\\theta$. A tail contributes $1-\\theta$.",
		"Changing the order of the factors leaves the product alone.",
		"The exponents count the heads and tails.",
	];
	return (
		<section aria-label="From tosses to powers" className="border-y py-4">
			<div className="flex justify-between items-center">
				<strong>From tosses to powers</strong>
				<span className="text-muted-foreground text-xs @lg:text-sm leading-normal">
					Step <Tex>{stage + 1}</Tex> of <Tex>4</Tex>
				</span>
			</div>
			<div className="mle-factors" data-step={stage}>
				{original.map((h, i) => (
					<div key={positions[i]} style={{ color: h ? blue : orange }}>
						<Coin head={h} />
						<span className="factor" style={{ animationDelay: `${i * 180}ms` }}>
							<Tex>{h ? theta : `1-${theta}`}</Tex>
						</span>
					</div>
				))}
			</div>
			<div className="mle-product">
				{stage === 3 && mix === 1 ? (
					<Tex>{`L(${theta})=${theta}^3(1-${theta})^2`}</Tex>
				) : stage === 0 ? (
					<Tex>{`L(${theta})=?`}</Tex>
				) : (
					<div className="mle-terms">
						{original.map((h, i) => (
							<span
								key={positions[i]}
								style={{
									color: h ? blue : orange,
									transform: `translate(${shifts[i] * 100 * mix}%,${shifts[i] * Math.sin(Math.PI * mix) * 17}px)`,
								}}
							>
								<Tex>{h ? theta : `(1-${theta})`}</Tex>
							</span>
						))}
						{[1, 2, 3, 4].map((i) => (
							<b key={i} style={{ left: `${i * 20}%` }}>
								·
							</b>
						))}
					</div>
				)}
			</div>
			<div
				className="text-muted-foreground text-xs @lg:text-sm leading-normal mt-2 mb-3"
				aria-live="polite"
			>
				<MathText>{notes[stage]}</MathText>
			</div>
			<div className="mt-2 flex items-center justify-between gap-2 border-t pt-2">
				<Button
					variant="flat-outline"
					disabled={stage === 0}
					onClick={() => next(stage - 1)}
					className="h-11"
				>
					Back
				</Button>
				<Button onClick={() => next((stage + 1) % 4)} className="h-11">
					{labels[stage]}
				</Button>
			</div>
		</section>
	);
}
export function Challenge() {
	const [picked, set] = useState<number | null>(null);
	return (
		<section aria-label="One more coin" className="border-y py-4">
			<h3 className="font-serif italic text-2xl mb-2">One more coin</h3>
			<p>
				I pick a different coin. This time we get <Tex>7</Tex> heads in{" "}
				<Tex>10</Tex> flips. Which coin would make this particular sequence most
				likely?
			</p>
			<div className="flex gap-2 my-4">
				{[0.5, 0.7, 0.9].map((t) => (
					<Button
						key={t}
						aria-label={`${t * 100}%`}
						variant={picked === t ? "default" : "flat-outline"}
						className="flex-1 h-11"
						aria-pressed={picked === t}
						onClick={() => set(t)}
					>
						<Tex>{`${100 * t}\\%`}</Tex>
					</Button>
				))}
			</div>
			<div aria-live="polite">
				{picked === null ? (
					"Make a guess before looking at the likelihood."
				) : (
					<>
						<Equation>
							{"L(" +
								fixed(picked, 1) +
								")=" +
								fixed(picked, 1) +
								"^7(" +
								fixed(1 - picked, 1) +
								")^3\\approx " +
								fixed(L(picked, 7, 10), 6)}
						</Equation>
						<p>
							{picked === 0.7
								? "Exactly. Seven of the ten flips came up heads. The coin that makes this sequence most likely could still be different from the one we flipped."
								: picked === 0.9
									? "This coin makes the seven heads easy to explain. What does it cost us for each of the three tails?"
									: "Each head costs us a factor of one half. Try a coin that favors heads."}
						</p>
					</>
				)}
			</div>
		</section>
	);
}
