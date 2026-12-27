import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	bestAic,
	curves,
	evaluate,
	predictor,
	response,
} from "@/registry/criteria/model";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import {
	blue,
	ink,
	paper,
	pencil,
	purple,
} from "@/registry/visualization/colors";
import { Readouts } from "@/registry/visualization/controls";
import { fmt } from "@/registry/visualization/format";
import { Legend } from "@/registry/visualization/legend";
import { Plot } from "@/registry/visualization/plot";
import { curvePath } from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";

export function Fit() {
	const [degree, setDegree] = useState(3);
	const { aic: score, coefficients } = curves[degree - 1];
	const k = degree + 1;
	const loss = score - 2 * k;
	const caption =
		degree === 3
			? "The cubic has the lowest AIC for these simulated data. Try degree $4$. Does the closer fit pay for another coefficient?"
			: degree < 3
				? "The fitted curve misses the bend in these simulated observations. Try degree $3$ and watch the AIC fall."
				: `This curve fits the sample more closely than the cubic, but AIC is $${fmt(score - bestAic, 2)}$ points higher. The extra terms cost more than they save.`;
	return (
		<FigureFrame
			number={1}
			title="Is the extra bend worth it?"
			reset={() => setDegree(3)}
			resetLabel="Reset to degree three"
			caption={caption}
			details={
				<Workings>
					<p>
						We fit a polynomial to the same <Tex>36</Tex> simulated points each
						time. Counting the intercept gives <Tex>{`k=${degree}+1=${k}`}</Tex>{" "}
						regression coefficients, following the convention in the Python
						example.
					</p>
					<Equation>{"\\mathrm{AIC}=-2\\ell(\\hat\\theta)+2k"}</Equation>
					<Equation>{`${fmt(loss, 2)}+2(${k})=${fmt(score, 2)}`}</Equation>
					<p>
						We use the maximized Gaussian log likelihood. Smaller AIC is better
						among models fitted to these same observations.
					</p>
				</Workings>
			}
		>
			<Legend
				items={[
					[ink, "Data", "dot"],
					[blue, "Fitted curve"],
					[purple, "Residuals", "dash"],
				]}
			/>
			<div className="text-xs text-muted-foreground font-medium mt-1">
				Response <Tex>y</Tex>
			</div>
			<Plot
				label={`Polynomial of degree ${degree}, AIC ${fmt(score, 2)}`}
				height={[205, 250]}
				margin={{ left: 24, right: 14, bottom: 42, top: 8 }}
				x={{
					domain: [-1.04, 1.04],
					ticks: [-1, -0.5, 0, 0.5, 1],
					title: "Predictor",
				}}
				y={{ domain: [1.5, 7.5], ticks: [2, 3, 4, 5, 6, 7] }}
			>
				{({ x, y, top, bottom }) => (
					<>
						{response.map((v, i) => (
							<line
								key={predictor(i)}
								x1={x(predictor(i))}
								x2={x(predictor(i))}
								y1={y(v)}
								y2={y(evaluate(coefficients, predictor(i)))}
								stroke={purple}
								opacity=".85"
								strokeDasharray="3 2"
								strokeWidth={1.6}
							/>
						))}
						<path
							d={curvePath(
								-1,
								1,
								x,
								(z) => y(evaluate(coefficients, z)),
								top,
								bottom,
							)}
							fill="none"
							stroke={blue}
							strokeWidth={2.7}
						/>
						{response.map((v, i) => (
							<circle
								key={predictor(i)}
								cx={x(predictor(i))}
								cy={y(v)}
								r={3.75}
								fill={ink}
								stroke={paper}
								strokeWidth={1.3}
							/>
						))}
					</>
				)}
			</Plot>
			<Readouts
				items={[
					[String.raw`Fit $-2\ell$`, fmt(loss, 2), ink],
					["Penalty $2k$", String(2 * k), purple],
					["AIC", fmt(score, 2), blue],
				]}
			/>
			<div className="flex justify-between border-t pt-3 items-center text-xs @xs:text-sm">
				<strong className="font-semibold">AIC above minimum</strong>
				<span className="text-muted-foreground">Select a degree</span>
			</div>
			<fieldset
				className="grid grid-cols-9 gap-0.5 @md:gap-1 mt-2 mb-1"
				aria-label="Choose polynomial degree"
			>
				{curves.map(({ aic: v }, i) => (
					<Button
						size="icon"
						variant="ghost"
						key={v}
						onClick={() => setDegree(i + 1)}
						aria-pressed={degree === i + 1}
						aria-label={`Degree ${i + 1}, AIC ${fmt(v, 2)}`}
						className="flex-col h-20 w-full justify-end pb-1"
					>
						<span
							aria-hidden="true"
							className="w-3/5 rounded-t-xs"
							style={{
								height: Math.max(1, (v - bestAic) * 2.1),
								background: i + 1 === degree ? blue : pencil,
								opacity: i + 1 === degree ? 1 : 0.55,
							}}
						/>
						<span
							className={
								i + 1 === degree
									? "font-semibold underline underline-offset-4"
									: undefined
							}
							style={{ color: i + 1 === degree ? blue : ink }}
						>
							<Tex>{i + 1}</Tex>
						</span>
					</Button>
				))}
			</fieldset>
		</FigureFrame>
	);
}
