import { Fragment, type ReactNode, useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import {
	coefficients,
	type Penalty,
	penalties,
	shrink,
	split,
} from "@/registry/linear/model";
import { Lead } from "@/registry/linear/scatter";
import { Tex } from "@/registry/tex";
import {
	blue,
	green,
	ink,
	orange,
	paper,
	purple,
	rose,
} from "@/registry/visualization/colors";
import { Options, Readouts, Slider } from "@/registry/visualization/controls";
import { fmt } from "@/registry/visualization/format";
import { Legend } from "@/registry/visualization/legend";
import { math } from "@/registry/visualization/math-text";
import { Plot } from "@/registry/visualization/plot";
import { PlotLabel } from "@/registry/visualization/plot-label";
import { linePath, snap } from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";

const inks = [blue, purple, green, rose, orange];
const range = { min: 0, max: 5, step: 0.05 };
const beta = (i: number) => `\\beta_${i + 1}`;
/** A quarter of a slider step needs four digits, and most values need two. */
const short = (v: number) =>
	v === 0 ? "0" : v.toFixed(4).replace(/(\.\d\d\d*?)0+$/, "$1");

/** β₁, β₂ and β₃ */
const list = (indices: number[]): ReactNode =>
	indices.map((i, k) => (
		<Fragment key={i}>
			{k > 0 && (k === indices.length - 1 ? " and " : " ")}
			<span className="whitespace-nowrap">
				<Tex>{beta(i)}</Tex>
				{k < indices.length - 2 && ","}
			</span>
		</Fragment>
	));

export function PathCaption({
	penalty,
	lambda,
}: {
	penalty: Penalty;
	lambda: number;
}) {
	if (lambda === 0)
		return (
			<>
				<Lead>No penalty.</Lead> All <Tex>{3}</Tex> methods start at the same
				least-squares coefficients.
			</>
		);
	const at = (method: Penalty, l: number) =>
		coefficients.map((b) => shrink(b, method, l));
	if (penalty === "Ridge")
		return (
			<>
				<Lead>Ridge shrinks every coefficient.</Lead> All <Tex>{5}</Tex> remain
				nonzero in this example. Switch to Lasso{" "}
				{at("Lasso", lambda).includes(0)
					? "at the same penalty"
					: "and raise the penalty"}{" "}
				to see which ones disappear.
			</>
		);
	const values = at(penalty, lambda);
	const last = at(penalty, range.max);
	const where = (test: (v: number, i: number) => boolean) =>
		values.flatMap((v, i) => (test(v, i) ? [i] : []));
	const zeros = where((v) => v === 0);
	const active = where((v) => v !== 0);
	// Some paths only reach zero past the end of the slider.
	const more = active.some((i) => last[i] === 0);
	return (
		<>
			<Lead>
				{penalty} at{" "}
				<span className="whitespace-nowrap">
					<Tex>{`\\lambda=${fmt(lambda, 2)}`}</Tex>.
				</span>
			</Lead>{" "}
			{zeros.length === 0 ? (
				"All features remain active. Increase the penalty to remove the smallest ones."
			) : active.length === 0 ? (
				<>
					All <Tex>{5}</Tex> coefficients are zero.
				</>
			) : (
				<>
					{list(zeros)} {zeros.length === 1 ? "is" : "are"} exactly zero.{" "}
					{more ? (
						"Increase the penalty to see which path reaches the axis next."
					) : (
						<>
							{list(active)} {active.length === 1 ? "stays" : "stay"} nonzero up
							to{" "}
							<span className="whitespace-nowrap">
								<Tex>{`\\lambda=${range.max}`}</Tex>.
							</span>
						</>
					)}
				</>
			)}
		</>
	);
}

export function Paths() {
	const [method, choose] = useState(1);
	const [lambda, set] = useState(1.6);
	const penalty = penalties[method];
	const values = coefficients.map((b) => shrink(b, penalty, lambda));
	const zeros = values.flatMap((v, i) => (v === 0 ? [i] : []));
	const active = values.length - zeros.length;
	const { l1, l2 } = split(penalty, lambda);
	return (
		<FigureFrame
			number={5}
			title="Which features stay?"
			resetLabel="Reset coefficient paths"
			reset={() => {
				choose(1);
				set(1.6);
			}}
			caption={<PathCaption penalty={penalty} lambda={lambda} />}
			details={
				<Workings>
					<p>
						In this five-feature example, the target and the predictors are
						centered, so there’s no intercept. The predictors are also
						orthogonal with <Tex>{"\\mathbb{X}^T\\mathbb{X}/n=I"}</Tex>. With
						mean squared loss, the coefficient paths have a closed form.
					</p>
					<Equation>
						{
							"\\hat\\beta_j=\\frac{\\operatorname{sign}(b_j)\\max(|b_j|-\\lambda_1/2,\\,0)}{1+\\lambda_2}"
						}
					</Equation>
					<p>
						Here <Tex>b_j</Tex> is the OLS coefficient.{" "}
						{penalty === "Ridge"
							? "Ridge puts the whole penalty on the squared norm"
							: penalty === "Lasso"
								? "Lasso puts the whole penalty on the absolute values"
								: "This Elastic Net gives each norm half of the penalty"}
						, so <Tex>{`\\lambda_1=${short(l1)}`}</Tex> and{" "}
						<Tex>{`\\lambda_2=${short(l2)}`}</Tex>. For the first feature,
					</p>
					<Equation>{`\\hat\\beta_1=\\frac{\\max(2.25-${short(l1 / 2)},\\,0)}{1+${short(l2)}}\\approx${fmt(values[0], 2)}.`}</Equation>
					<table className="w-full text-center">
						<thead>
							<tr>
								<th scope="col" className="text-left font-medium">
									Feature
								</th>
								{coefficients.map((b, i) => (
									<th key={b} scope="col">
										<Tex>{i + 1}</Tex>
									</th>
								))}
							</tr>
						</thead>
						<tbody className="text-foreground">
							{[
								["b_j", coefficients] as const,
								["\\hat\\beta_j", values] as const,
							].map(([name, row]) => (
								<tr key={name} className="border-t">
									<th scope="row" className="py-1.5 text-left">
										<Tex>{name}</Tex>
									</th>
									{coefficients.map((b, i) => (
										<td key={b}>
											<Tex>{row[i] === 0 ? 0 : fmt(row[i], 2)}</Tex>
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</Workings>
			}
			next={{ label: "Back to the first figure", target: 1 }}
		>
			<Options
				label="Penalty type"
				names={[...penalties]}
				active={method}
				select={choose}
			/>
			<Legend
				renderLabel={math}
				items={inks.map((color, i) => [color, `$${beta(i)}$`])}
			/>
			<Plot
				x={{ domain: [0, 5], ticks: [0, 1, 2, 3, 4, 5] }}
				y={{ domain: [-1.95, 2.6], ticks: [-1, 0, 1, 2] }}
				margin={{ right: 26, bottom: 28 }}
				height={[256, 320]}
				label={`${penalty} at penalty ${fmt(lambda, 2)}. The coefficients are ${values.map((v) => (v === 0 ? "zero" : fmt(v, 2))).join(", ")}.`}
				pick={(p) => set(snap(p.x, range))}
				overlay={(frame) => (
					<>
						<PlotLabel
							frame={frame}
							x={frame.right + 17}
							y={frame.bottom + 13}
							color={ink}
						>
							{"\\lambda"}
						</PlotLabel>
						{/* Named at the start, so colour isn't the only way to tell. */}
						{coefficients.map((b, i) => (
							<PlotLabel
								key={b}
								frame={frame}
								x={frame.left + 14}
								y={frame.y(b) - 13 * Math.sign(b)}
								color={inks[i]}
							>
								{beta(i)}
							</PlotLabel>
						))}
					</>
				)}
			>
				{({ x, y, top, bottom }) => (
					<>
						{coefficients.map((b, i) => (
							<path
								key={b}
								d={linePath(
									Array.from({ length: 501 }, (_, k) => ({
										x: x(k / 100),
										y: y(shrink(b, penalty, k / 100)),
									})),
								)}
								fill="none"
								stroke={inks[i]}
								strokeWidth={2.6}
								strokeLinejoin="round"
							/>
						))}
						<path
							d={`M${x(lambda)} ${top}V${bottom}`}
							stroke={ink}
							strokeWidth={1.3}
							strokeDasharray="4 4"
						/>
						{coefficients.map((b, i) => (
							// Zeros share one dot in the colour of no single feature.
							<circle
								key={b}
								cx={x(lambda)}
								cy={y(values[i])}
								r={5.4}
								fill={values[i] === 0 ? ink : inks[i]}
								stroke={paper}
								strokeWidth={1.7}
							/>
						))}
					</>
				)}
			</Plot>
			<Readouts
				items={[
					["Active features", `${active}\\,/\\,5`, ink],
					["Set to zero", String(zeros.length), ink],
				]}
			/>
			<Slider
				label={
					<>
						Penalty <Tex>{"\\lambda"}</Tex>
					</>
				}
				name="Penalty lambda"
				value={lambda}
				onChange={set}
				{...range}
			/>
		</FigureFrame>
	);
}
