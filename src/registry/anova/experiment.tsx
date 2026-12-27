import { type PointerEvent, type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { Grove } from "@/registry/anova/grove";
import { critical, density, grand, stats } from "@/registry/anova/model";
import { useExperiment } from "@/registry/anova/session";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import {
	blue,
	ink,
	orange,
	paper,
	primary,
} from "@/registry/visualization/colors";
import { Options, Readouts, Slider } from "@/registry/visualization/controls";
import { fmt } from "@/registry/visualization/format";
import { Legend } from "@/registry/visualization/legend";
import { Plot } from "@/registry/visualization/plot";
import { MathLabel } from "@/registry/visualization/plot-label";
import { clamp, curvePath } from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";

// Show another digit if rounding would put the result exactly on the cutoff.
const probabilityDigits = (p: number) =>
	Math.abs(p - 0.05) < 0.000005 ? 6 : 5;
const pv = (p: number) =>
	p < 0.00001 ? "<0.00001" : fmt(p, probabilityDigits(p));
const statisticDigits = (value: number) =>
	Math.abs(value - critical) < 0.0005 ? 4 : 3;
const statistic = (value: number) => fmt(value, statisticDigits(value));

function focusSlider(e: PointerEvent) {
	if (e.target instanceof HTMLInputElement)
		e.target.focus({ preventScroll: true });
}
function SpreadSlider() {
	const { experiment, change } = useExperiment();
	return (
		<Slider
			label="Within-group spread"
			min={0.5}
			max={1.75}
			step={0.01}
			value={experiment.spread}
			onChange={(spread) => change({ spread })}
			format={(v) => `${fmt(v, 2)}\\times`}
		/>
	);
}
export function Heading({ children }: { children: ReactNode }) {
	return (
		<div className="hint">
			<span>Height after one year</span>
			<span>{children}</span>
		</div>
	);
}
export function Spread() {
	const {
		experiment: { spread, gap },
		change,
		reset,
	} = useExperiment();
	const { F, p } = stats(spread, gap),
		real = spread === 1 && gap === 1;
	return (
		<FigureFrame
			number={2}
			title="Same means, same result?"
			resetLabel="Restore the experiment"
			reset={reset}
			caption={
				(real
					? "Now, suppose the averages stay the same. What happens if we spread the trees out within each group?"
					: gap === 1
						? "All three means stayed put. " +
							(spread > 1
								? "The trees in each group are more spread out, so the same differences are harder to distinguish."
								: "The heights in each group are closer together, so the differences between groups stand out.")
						: "The horizontal lines move with the group means. Compare the distance between them with the spread of the individual trees.") +
				" " +
				(p < 0.05
					? "We reject equal means at $5\\%$."
					: "We can’t rule out equal means at $5\\%$.")
			}
			next={{ label: "See these numbers in the table", target: 4 }}
		>
			<Heading>{real ? "Original heights" : "What-if heights"}</Heading>
			<Grove spread={spread} gap={gap} height={248} />
			<Readouts
				items={[
					["$F$ statistic", statistic(F), ink],
					["$p$-value", pv(p), primary],
					["Reject $H_0$?", p < 0.05 ? "\\text{Yes}" : "\\text{No}", ink],
				]}
			/>
			<div className="lines" onPointerDownCapture={focusSlider}>
				<SpreadSlider />
				<Slider
					label="Gaps between means"
					min={0}
					max={1.5}
					step={0.01}
					value={gap}
					onChange={(gap) => change({ gap })}
					format={(v) => `${fmt(v, 2)}\\times`}
				/>
			</div>
			<div className="actions">
				<Button
					variant="flat-outline"
					size="sm"
					className="h-11"
					onClick={reset}
				>
					Original data
				</Button>
				<Button
					size="sm"
					className="h-11"
					aria-label="Try 50% more spread"
					onClick={() => change({ spread: 1.5, gap: 1 })}
				>
					<span>
						Try <Tex>{"50\\%"}</Tex> more spread
					</span>
				</Button>
			</div>
		</FigureFrame>
	);
}
export function Table() {
	const {
		experiment: { spread, gap },
		reset,
	} = useExperiment();
	const [idx, choose] = useState(1),
		{ between, within, F, p } = stats(spread, gap);
	return (
		<FigureFrame
			number={4}
			title="Building the ANOVA table"
			resetLabel="Reset the table"
			reset={() => {
				reset();
				choose(1);
			}}
			caption={
				idx === 0
					? "For each group, take the distance from its mean to the overall mean. Square it and multiply by the number of trees in that group. Adding those three amounts gives us $" +
						fmt(between, 2) +
						"$."
					: idx === 1
						? "Each stem measures how far one tree is from its group mean. Square the lengths and add them up. That gives us the residual sum of squares, $" +
							fmt(within, 2) +
							"$."
						: "Divide each sum of squares by its degrees of freedom. The ratio of those two mean squares is our $F$ statistic."
			}
			details={
				<Workings>
					<Equation>
						{idx === 0
							? "SS_{\\text{method}}=10\\sum_{j=1}^3(\\bar x_j-\\bar x)^2"
							: idx === 1
								? "SS_{\\text{res}}=\\sum_{j=1}^3 \\sum_{i=1}^{10}(x_{ij}-\\bar x_j)^2"
								: `F\\approx\\frac{${fmt(between, 2)}/2}{${fmt(within, 2)}/27}\\approx${statistic(F)}`}
					</Equation>
					<p>
						In the original R example, the call to <code>lm()</code> fits one
						mean per group. Pass that fit to <code>anova()</code> to get the
						table.
					</p>
					<pre>{`height_fit <- lm(
  Height ~ Method,
  data = stack_height_dataset
)
anova(height_fit)`}</pre>
				</Workings>
			}
			next={{ label: "Read the p-value", target: 5 }}
		>
			<Options
				label="Explore a row"
				names={["Between groups", "Within groups", "$F$ ratio"]}
				active={idx}
				select={choose}
			/>
			<div className="hint">
				<span>
					{spread === 1 && gap === 1 ? "Original data" : "What-if data"}
				</span>
				<Button
					className="h-11"
					size="sm"
					variant="flat-outline"
					onClick={reset}
					disabled={spread === 1 && gap === 1}
				>
					Use R data
				</Button>
			</div>
			<Grove
				mode={idx === 0 ? "between" : idx === 1 ? "within" : "ratio"}
				height={208}
				gap={gap}
				spread={spread}
			/>
			<div className="key">
				<span className="dash" />
				Overall mean <Tex>{fmt(grand, 3)}</Tex>
			</div>
			<table aria-label="ANOVA table">
				<thead>
					<tr>
						{["Source", "Df", "Sum Sq", "Mean Sq", "F"].map((t) => (
							<th key={t}>{t === "F" ? <Tex>F</Tex> : t}</th>
						))}
					</tr>
				</thead>
				<tbody>
					{[between, within].map((v, i) => (
						<tr
							key={i === 0 ? "method" : "residuals"}
							className={idx === i ? "lit" : ""}
						>
							<th>{i === 0 ? "Method" : "Residuals"}</th>
							<td>
								<Tex>{i === 0 ? 2 : 27}</Tex>
							</td>
							<td>
								<Tex>{fmt(v, 2)}</Tex>
							</td>
							<td className={idx === 2 ? "lit" : ""}>
								<Tex>{fmt(v / (i === 0 ? 2 : 27), 3)}</Tex>
							</td>
							<td className={idx === 2 && !i ? "lit" : ""}>
								{i === 0 ? <Tex>{statistic(F)}</Tex> : ""}
							</td>
						</tr>
					))}
				</tbody>
			</table>
			<div className="action">
				<code>
					{spread === 1 && gap === 1 ? "anova(height_fit)" : "What-if result"}
				</code>
				<Tex>{`p${p < 0.00001 ? "" : "="}${pv(p)}`}</Tex>
			</div>
		</FigureFrame>
	);
}
export function Test() {
	const {
		experiment: { spread, gap },
		change,
		reset,
	} = useExperiment();
	const { F, p } = stats(spread, gap),
		[zoom, setZoom] = useState(false),
		actual = spread === 1 && gap === 1,
		high = spread === 1.5 && gap === 1;
	const lo = zoom ? Math.max(0, F - 1) : 0,
		hi = zoom ? F + 5 : Math.max(10, F * 1.15),
		Y = density(lo) * 1.06;
	const tick = zoom ? 1 : hi > 40 ? 20 : hi > 20 ? 10 : hi > 11 ? 5 : 2;
	const ticks = Array.from(
		{ length: 1 + Math.floor(hi / tick) },
		(_, i) => i * tick,
	).filter((t) => t >= lo && t <= hi);
	return (
		<FigureFrame
			number={5}
			title="How unusual is our result?"
			resetLabel="Reset the F test"
			reset={() => {
				reset();
				setZoom(false);
			}}
			caption={
				"Suppose the three population means are equal. Under the model, the chance of seeing an $F$ statistic at least this large is " +
				(p < 0.00001
					? "less than $0.001\\%$"
					: p === 1
						? "$100\\%$"
						: `about $${fmt(100 * p, probabilityDigits(p) - 2)}\\%$`) +
				". " +
				(p < 0.05
					? "That puts us past the $5\\%$ cutoff."
					: "We don’t have enough evidence to reject equal means at $5\\%$.")
			}
			details={
				<Workings>
					<p>
						The numerator has <Tex>2</Tex> degrees of freedom and the
						denominator has <Tex>27</Tex>. In R we can find the cutoff and the
						right-tail probability with
					</p>
					<pre>{`qf(0.95, 2, 27)
pf(
  ${fmt(F, 6)}, 2, 27,
  lower.tail = FALSE
)`}</pre>
					<p>
						A small <Tex>p</Tex>-value gives us evidence that at least one mean
						differs. It doesn’t tell us which pairs differ.
					</p>
				</Workings>
			}
		>
			{gap !== 1 && (
				<div className="hint">
					Gaps between means <Tex>{`${fmt(gap, 2)}\\times`}</Tex>
				</div>
			)}
			<Options
				label="Compare two experiments"
				accessibleName={(_, i) => (i ? "50% more spread" : "Original data")}
				names={["Original data", "$50\\%$ more spread"]}
				active={actual ? 0 : high ? 1 : -1}
				select={(i) => {
					change({ spread: i ? 1.5 : 1, gap: 1 });
				}}
			/>
			<Legend
				items={[
					[orange, "Cutoff", "dash"],
					[blue, "Observed", "dot"],
					[
						blue,
						"Right tail",
						<span
							key="tail"
							style={{
								display: "inline-block",
								background: blue,
								width: 14,
								height: 10,
								opacity: 0.34,
							}}
						/>,
					],
				]}
			/>
			<Plot
				label={`F distribution with 2 and 27 degrees of freedom. Observed F ${statistic(F)}. Cutoff ${fmt(critical, statisticDigits(F))}. Right tail ${pv(p)}`}
				x={{
					domain: [lo, hi],
					ticks,
					title: zoom ? "F statistic · enlarged tail" : "F statistic",
				}}
				y={{ domain: [0, Y], ticks: [] }}
				height={[246, 272]}
				margin={{ top: 55, left: 12, right: 16, bottom: 44 }}
			>
				{({ x, y, left, right, top, bottom, width }) => {
					const d = curvePath(
							lo,
							hi,
							x,
							(v) => y(density(v)),
							0,
							bottom + 0.01,
						),
						shaded = curvePath(
							F,
							hi,
							x,
							(v) => y(density(v)),
							0,
							bottom + 0.01,
						);

					const cut = critical >= lo,
						cutoffX = clamp(x(critical), 31, width - 31);
					const fX = clamp(x(F), 36, width - 38);
					return (
						<>
							<path
								d={`${d}L${right} ${bottom}H${left}Z`}
								fill={ink}
								opacity={0.045}
							/>
							<path
								d={`${shaded}L${right} ${bottom}H${x(F)}Z`}
								fill={blue}
								opacity=".42"
							/>
							<path d={d} stroke={ink} strokeWidth="2.35" fill="none" />
							{cut && (
								<path
									d={`M${x(critical)} ${top - 4}V${bottom}`}
									stroke={orange}
									strokeWidth="1.8"
									strokeDasharray="5 4"
								/>
							)}
							<path
								d={`M${x(F)} ${top - 5}V${bottom}`}
								stroke={blue}
								strokeWidth="2.1"
							/>
							<circle
								cx={x(F)}
								cy={y(density(F))}
								r="5"
								stroke={paper}
								strokeWidth="1.4"
								fill={blue}
							/>
							<MathLabel color={orange} x={cutoffX} y={top - 40} size={15}>
								{(cut ? "" : "\\leftarrow ") +
									fmt(critical, statisticDigits(F))}
							</MathLabel>
							<MathLabel color={blue} x={fX} halo y={top - 17} size={15}>
								{`F=${statistic(F)}`}
							</MathLabel>
							<path
								d={`M${x(F)} ${bottom}H${right}`}
								stroke={blue}
								strokeWidth="3"
							/>
						</>
					);
				}}
			</Plot>
			<div className="lines" onPointerDownCapture={focusSlider}>
				<SpreadSlider />
			</div>
			<div className="action">
				<span className="result">
					<Tex>{`p${p < 0.00001 ? "" : "="}${pv(p)}`}</Tex>
				</span>
				<Button
					className="h-11"
					variant="flat-outline"
					onClick={() => setZoom(!zoom)}
				>
					{zoom ? "Full curve" : "Zoom into tail"}
				</Button>
			</div>
		</FigureFrame>
	);
}
