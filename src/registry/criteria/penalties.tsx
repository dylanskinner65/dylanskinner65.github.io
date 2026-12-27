import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	carGain,
	changes,
	digits,
	gainAt,
	sizes,
} from "@/registry/criteria/model";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import {
	blue,
	ink,
	orange,
	paper,
	pencil,
	purple,
} from "@/registry/visualization/colors";
import { Slider } from "@/registry/visualization/controls";
import { fmt, signed } from "@/registry/visualization/format";
import { DragHandle } from "@/registry/visualization/interaction";
import { Plot } from "@/registry/visualization/plot";
import { MathLabel } from "@/registry/visualization/plot-label";
import { clamp } from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";

const deltaLabel = (v: number) =>
	v === 0 ? "0" : signed(v, Math.abs(v) < 0.005 ? 5 : 2);

export function Penalties() {
	const [n, setSize] = useState(392),
		[gain, setGain] = useState(carGain);
	const { bic, a, b } = changes(n, gain);
	const original = n === 392 && gain === carGain;
	const precision = b !== 0 && Math.abs(b) < 0.01 ? 5 : 2;
	const shownGain = gain.toFixed(precision),
		shownBic = bic.toFixed(precision);
	const verdict = (v: number) =>
		v === 0 ? "Tied" : v > 0 ? "Leave out" : "Add";
	const bicTie = b === 0,
		aicTie = a === 0;
	const snap = (v: number) => setGain(gainAt(v, n));
	const caption = original
		? "For the $392$ cars in Auto MPG, adding cylinder count improves the fit by $2.44$ points. That clears AIC’s $2$-point threshold but falls short of BIC’s $5.97$."
		: aicTie
			? "With or without cylinder count, AIC is the same. BIC still favors omitting cylinder count. Move the gain slightly right to see the criteria disagree."
			: bicTie
				? "With or without cylinder count, BIC is the same. AIC already favors including cylinder count. Move the gain slightly right and both will favor adding it."
				: a > 0
					? "The gain falls short of both penalties. Both criteria favor the model without cylinder count."
					: b < 0
						? "The gain exceeds both penalties. Both criteria favor the model with cylinder count."
						: "The gain falls between the two penalties. AIC favors including cylinder count and BIC favors leaving it out.";
	// Substitution needs more precision than the label when the gain
	// comes from the data or a previous sample size's exact tie.
	const gainText = bicTie
		? `\\ln(${digits(n)})`
		: String(Number(gain.toFixed(5)));
	return (
		<FigureFrame
			number={2}
			title="Does cylinder count help?"
			resetLabel="Reset to the Auto MPG example"
			reset={() => {
				setSize(392);
				setGain(carGain);
			}}
			caption={caption}
			details={
				<Workings>
					<p>
						Adding cylinder count as one numeric predictor adds one coefficient.
						The gain in fit is twice the increase in maximized log likelihood.
					</p>
					<Equation>{"g=2(\\ell_{\\rm with}-\\ell_{\\rm without})"}</Equation>
					<p>
						Subtract the score without cylinder count from the score with
						cylinder count. A negative change favors including cylinder count.
						Zero means the two models tie under that criterion.
					</p>
					<Equation>{`\\Delta\\mathrm{AIC}=2-${gainText}${aicTie ? "=" : "\\approx "}${fmt(a, 2)}`}</Equation>
					<Equation>{`\\Delta\\mathrm{BIC}=\\ln(${digits(n)})-${gainText}${bicTie ? "=" : "\\approx "}${Math.abs(b) < 0.005 && !bicTie ? b.toFixed(5) : fmt(b, 2)}`}</Equation>
					<p>
						Changing the sample size holds the gain fixed to isolate the
						penalty. Only the reset values come from the car data. The tie
						buttons use exact thresholds, even when the labels round them.
					</p>
				</Workings>
			}
		>
			<div className="text-sm leading-relaxed text-muted-foreground">
				Drag the dot past a threshold to see that criterion favor including
				cylinder count.
			</div>
			<Plot
				label={`Gain ${shownGain}. AIC threshold 2, ${verdict(a)}. BIC threshold ${shownBic}, ${verdict(b)}.`}
				x={{ domain: [0, 10], ticks: [] }}
				y={{ domain: [0, 1], ticks: [] }}
				height={[164, 174]}
				margin={{ left: 23, right: 23, top: 56, bottom: 66 }}
				pick={({ x }) => snap(x)}
				overlay={(frame) => (
					<DragHandle
						frame={frame}
						axis="x"
						at={{ x: gain, y: 0.5 }}
						color={ink}
						name="Gain in fit"
						min={0}
						max={10}
						step={0.01}
						valueText={
							shownGain + (bicTie ? ", BIC tie" : aicTie ? ", AIC tie" : "")
						}
						onChange={snap}
					/>
				)}
			>
				{({ width, left, right, top, bottom, x, y }) => {
					const aicX = x(2),
						bicX = x(bic),
						mark = x(gain),
						mid = y(0.5),
						narrow = width < 460;
					const font = narrow ? 13 : 14;
					const span = precision === 2 ? 47 : 58,
						gainLabel = clamp(mark, span + 1, width - span - 1);
					const aicLabel = clamp(aicX, 36, width - 36),
						bicLabel = clamp(bicX, aicLabel + 84, width - 56);
					return (
						<>
							<defs>
								<pattern
									id="criteria-stripes"
									patternUnits="userSpaceOnUse"
									width="7"
									height="7"
								>
									<path
										d="M-1 1L1 -1 M0 7L7 0 M6 8L8 6"
										stroke={purple}
										opacity=".26"
										strokeWidth="1.2"
									/>
								</pattern>
							</defs>
							<rect
								x={left}
								y={top}
								width={right - left}
								height={bottom - top}
								rx={6}
								fill={pencil}
								opacity=".09"
							/>
							<rect
								x={aicX}
								y={top}
								width={bicX - aicX}
								height={bottom - top}
								fill={purple}
								opacity=".12"
							/>
							<rect
								x={aicX}
								y={top}
								width={bicX - aicX}
								height={bottom - top}
								fill="url(#criteria-stripes)"
							/>
							<path
								d={`M${left} ${mid}H${right}`}
								stroke={pencil}
								opacity=".65"
							/>
							{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((j) => (
								<path
									key={j}
									d={`M${x(j)} ${mid - 4}v8`}
									stroke={pencil}
									opacity=".7"
								/>
							))}
							{[0, 10].map((j) => (
								<MathLabel
									key={j}
									x={x(j) + (j === 0 ? -7 : 7)}
									anchor={j === 0 ? "end" : "start"}
									y={mid}
									size={font}
								>
									{j}
								</MathLabel>
							))}
							{(
								[
									[aicX, aicLabel, blue, "AIC", "2.00"],
									[bicX, bicLabel, orange, "BIC", shownBic],
								] as const
							).map(([thresholdX, labelX, color, name, value], j) => (
								<g key={name}>
									<path
										d={`M${thresholdX} ${top - 5} V${bottom + 6}L${labelX} ${bottom + 19}`}
										fill="none"
										stroke={color}
										strokeWidth="2"
										strokeDasharray={j ? undefined : "5 2"}
									/>
									{j ? (
										<rect
											x={thresholdX - 4}
											y={bottom - 4}
											width="8"
											height="8"
											fill={color}
										/>
									) : (
										<circle cx={thresholdX} cy={bottom} r="4.3" fill={color} />
									)}
									<MathLabel
										x={labelX}
										y={bottom + 34}
										color={color}
										weight={600}
										size={font}
									>{`${name} $${value}$`}</MathLabel>
								</g>
							))}
							<path
								d={`M${gainLabel} 37 L${mark} ${top - 7}V${mid - 6}`}
								stroke={ink}
								fill="none"
								strokeWidth="1.75"
							/>
							<rect
								x={gainLabel - span}
								y={9}
								width={2 * span}
								height={29}
								rx={7}
								fill={ink}
							/>
							<MathLabel
								x={gainLabel}
								y={23.5}
								size={14}
								color={paper}
								weight={600}
							>{`Gain $${shownGain}$`}</MathLabel>
						</>
					);
				}}
			</Plot>
			<div className="flex items-center justify-center gap-2 text-xs @xs:text-sm text-muted-foreground mb-4">
				<svg aria-hidden="true" width="22" height="14">
					<rect width="22" height="14" rx="2" fill={purple} opacity=".12" />
					<rect width="22" height="14" rx="2" fill="url(#criteria-stripes)" />
				</svg>
				Striped band shows disagreement
			</div>
			<div
				className="grid grid-cols-2 border-y py-3 text-center"
				aria-live="polite"
			>
				{(
					[
						[a, blue, "AIC"],
						[b, orange, "BIC"],
					] as const
				).map(([v, c, id], j) => (
					<div key={id} className={j ? "border-l" : ""}>
						<div
							className="text-xs @xs:text-sm font-medium"
							style={{ color: c }}
						>
							{id}
						</div>
						<div className="text-base @lg:text-lg font-semibold mt-0.5">
							{v === 0 ? "Models tie" : v < 0 ? "Include it" : "Leave it out"}
						</div>
						<div className="text-sm text-muted-foreground mt-0.5">
							<Tex>{`\\Delta\\mathrm{${id}}=${deltaLabel(v)}`}</Tex>
						</div>
					</div>
				))}
			</div>
			<div className="mt-2">
				<Slider
					label="Sample size"
					name="Sample size"
					min={0}
					max={sizes.length - 1}
					step={1}
					value={sizes.indexOf(n)}
					format={(i) => digits(sizes[i])}
					valueText={String(n)}
					onChange={(i) => setSize(sizes[i])}
				/>
			</div>
			<div className="text-xs @xs:text-sm text-muted-foreground mb-3">
				Increase the sample size to move the BIC threshold right and widen the
				band.
			</div>
			<div className="flex gap-2">
				<Button
					variant={aicTie ? "secondary" : "flat-outline"}
					size="sm"
					aria-pressed={aicTie}
					className="h-11 flex-1"
					onClick={() => setGain(2)}
				>
					Show AIC tie
				</Button>
				<Button
					variant={bicTie ? "secondary" : "flat-outline"}
					size="sm"
					aria-pressed={bicTie}
					className="h-11 flex-1"
					onClick={() => setGain(bic)}
				>
					Show BIC tie
				</Button>
			</div>
		</FigureFrame>
	);
}
