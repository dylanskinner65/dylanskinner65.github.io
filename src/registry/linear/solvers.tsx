import { useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import {
	duplicate,
	norm,
	ols,
	predict,
	rss,
	rssPair,
	sample,
	svd,
} from "@/registry/linear/model";
import { Action, FitLine, Lead, Scatter } from "@/registry/linear/scatter";
import { Tex } from "@/registry/tex";
import { green, ink, purple } from "@/registry/visualization/colors";
import {
	Legend,
	Options,
	Readouts,
	Slider,
} from "@/registry/visualization/controls";
import { fmt } from "@/registry/visualization/format";
import { Equation, Workings } from "@/registry/visualization/workings";

const gap = Math.max(
	...sample.map(({ x }) => Math.abs(predict(ols, x) - predict(svd, x))),
);
const [digits, power] = gap.toExponential(1).split("e");
const gapTex = gap ? `${digits}\\times10^{${Number(power)}}` : "0";

export function Solvers() {
	const [copied, choose] = useState(0);
	const [share, setShare] = useState(0.3);
	const { intercept, slope } = ols;
	const weights = [intercept, share * slope, (1 - share) * slope];
	const equal = share === 0.5;
	const mine = copied ? "Your fit" : "Normal equations";
	return (
		<FigureFrame
			number={3}
			figureNumber={<Tex>{3}</Tex>}
			title="Do the two fits agree?"
			resetLabel="Reset solvers"
			reset={() => {
				choose(0);
				setShare(0.3);
			}}
			caption={
				!copied ? (
					<>
						<Lead>The lines coincide.</Lead> The solid and dashed fits have the
						same residual sum of squares to <Tex>{3}</Tex> decimal places. Try
						duplicating the predictor.
					</>
				) : equal ? (
					<>
						<Lead>That’s the SVD solution.</Lead> Every split of the weight
						gives this same line. The equal split has the smallest norm.
					</>
				) : (
					<>
						<Lead>Many answers, one line.</Lead> Both columns contain the same
						values. Only the sum of their coefficients matters. The minimum-norm
						SVD solution divides the slope equally.
					</>
				)
			}
			details={
				<Workings>
					{copied ? (
						<>
							<p>
								With <Tex>x_1=x_2=x</Tex>, the design matrix has <Tex>{3}</Tex>{" "}
								columns but rank <Tex>{duplicate.rank}</Tex>. That makes{" "}
								<Tex>{"\\mathbb{X}^T\\mathbb{X}"}</Tex> singular, so the normal
								equations have no single answer. You can slide between solutions
								because
							</p>
							<Equation>
								{"\\beta_1x_1+\\beta_2x_2=(\\beta_1+\\beta_2)x."}
							</Equation>
							<p>
								The SVD skips the zero singular value and chooses{" "}
								<Tex>{`\\hat\\beta_1=\\hat\\beta_2\\approx${fmt(duplicate.beta[1], 4)}`}</Tex>
								. Compare the norms, with the intercept included.
							</p>
							<Equation>{`\\begin{aligned}\\text{Yours}\\quad\\lVert\\boldsymbol\\beta\\rVert_2&\\approx${fmt(norm(weights), 4)}\\\\\\text{SVD}\\quad\\lVert\\hat{\\boldsymbol\\beta}\\rVert_2&\\approx${fmt(norm(duplicate.beta), 4)}\\end{aligned}`}</Equation>
						</>
					) : (
						<>
							<p>
								Both methods solve the same least-squares problem. Computed in
								your browser, their fitted values differ by at most{" "}
								<Tex>{gapTex}</Tex>.
							</p>
							<Equation>{`\\hat y\\approx${fmt(intercept, 5)}+${fmt(slope, 5)}x`}</Equation>
						</>
					)}
				</Workings>
			}
			next={{ label: "See how penalties change the fit" }}
		>
			<Options
				label="Predictors"
				names={["Original data", "Duplicate the predictor"]}
				active={copied}
				select={choose}
			/>
			<Legend
				items={[
					[ink, "Data", "dot"],
					[green, mine],
					[purple, copied ? "SVD fit" : "SVD", "dash"],
				]}
			/>
			<Scatter
				bottom={-3}
				top={36}
				ticks={[0, 10, 20, 30]}
				height={[256, 320]}
				label={
					copied
						? `The predictor appears twice, with weights ${fmt(weights[1])} and ${fmt(weights[2])}. Your fit and the SVD fit are the same line, with a residual sum of squares of ${fmt(rssPair(weights))}.`
						: `The normal equations and the SVD give the same line, with intercept ${fmt(intercept)}, slope ${fmt(slope)} and a residual sum of squares of ${fmt(rss(ols))}.`
				}
			>
				{(frame) => (
					<>
						<FitLine frame={frame} line={ols} color={green} width={5.4} />
						<FitLine
							frame={frame}
							line={
								copied
									? {
											intercept: duplicate.beta[0],
											slope: duplicate.beta[1] + duplicate.beta[2],
										}
									: svd
							}
							color={purple}
							width={5.4}
							dash="10 12"
						/>
					</>
				)}
			</Scatter>
			<Readouts
				renderLabel={copied ? (label) => <Tex>{label}</Tex> : undefined}
				items={
					copied
						? [
								["\\beta_1", fmt(weights[1]), green],
								["\\beta_2", fmt(weights[2]), green],
								["\\mathrm{RSS}", fmt(rssPair(weights)), ink],
							]
						: [
								["Normal equations RSS", fmt(rss(ols)), green],
								["SVD RSS", fmt(rss(svd)), purple],
							]
				}
			/>
			{copied === 1 && (
				<>
					<Slider
						label={
							<>
								Share on <Tex>x_1</Tex>
							</>
						}
						name="Share on the first copy"
						value={share}
						max={1}
						step={0.01}
						format={(v) => `${Math.round(100 * v)}\\%`}
						onChange={setShare}
					/>
					<Action
						hint="Move weight between the identical predictors."
						name="Split equally"
						act={() => setShare(0.5)}
					/>
				</>
			)}
		</FigureFrame>
	);
}
