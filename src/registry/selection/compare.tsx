import { useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import {
	actual,
	counts,
	predictions,
	scores,
} from "@/registry/selection/model";
import { Tex } from "@/registry/tex";
import {
	blue,
	green,
	ink,
	orange,
	paper,
	pencil,
} from "@/registry/visualization/colors";
import { Options, Readouts } from "@/registry/visualization/controls";
import { fmt } from "@/registry/visualization/format";
import { Legend } from "@/registry/visualization/legend";
import { Plot } from "@/registry/visualization/plot";
import { Equation, Workings } from "@/registry/visualization/workings";

const models = ["All features", "Stepwise", "Lasso"];
const captions = [
	"The full model sets the baseline. Try the two smaller models on these same $79$ cars.",
	"Stepwise keeps just weight, model year and the US indicator. Its error is close to Lasso’s on this split.",
	"Lasso keeps $7$ features. The difference from stepwise is only $" +
		fmt(Math.abs(scores[1] - scores[2]), 2) +
		"$ in mean squared error on this split.",
];

export function Compare() {
	const [index, setIndex] = useState(1);
	const predicted = predictions[index];
	const color = [blue, green, orange][index];
	const mse = fmt(scores[index], 2);
	return (
		<FigureFrame
			number={4}
			title="How close are the predictions?"
			resetLabel="Return to stepwise"
			reset={() => setIndex(1)}
			caption={
				"Each line connects a prediction to the actual mileage for the same car. " +
				captions[index]
			}
			details={
				<Workings>
					<p>
						To keep the test cars out of feature selection, this comparison
						reruns selection on the <Tex>313</Tex> training cars. Stepwise tries
						dropping the slope with the largest <Tex>p</Tex>-value and stops
						when BIC no longer improves. Lasso chooses its penalty by BIC. The
						split uses seed <Tex>334</Tex>.
					</p>
					<Equation>
						{"\\mathrm{MSE}=\\frac{1}{79}\\sum_{i=1}^{79}(y_i-\\hat y_i)^2"}
					</Equation>
					{scores.map((s, j) => (
						<div key={models[j]} className="border-t flex justify-between pt-1">
							<span>{models[j]}</span>
							<Tex>{`\\mathrm{MSE}=${s.toFixed(3)}`}</Tex>
						</div>
					))}
				</Workings>
			}
		>
			<Options
				names={models}
				active={index}
				label="Prediction model"
				select={setIndex}
			/>
			<Legend
				items={[
					[color, "Prediction", "dot"],
					[pencil, "Perfect prediction", "dash"],
				]}
			/>
			<div className="text-xs text-muted-foreground font-medium mt-2">
				Predicted MPG
			</div>
			<Plot
				label={`${models[index]} predictions for ${actual.length} test cars. Mean squared error ${mse}.`}
				x={{ domain: [5, 48], ticks: [10, 20, 30, 40], title: "Actual MPG" }}
				y={{ domain: [5, 48], ticks: [10, 20, 30, 40] }}
				height={[255, 300]}
			>
				{({ x, y }) => (
					<>
						<line
							x1={x(5)}
							y1={y(5)}
							x2={x(48)}
							y2={y(48)}
							stroke={pencil}
							strokeWidth="1.6"
							strokeDasharray="5 4"
						/>
						{actual.map((t, j) => (
							<line
								key={`${t}-${predicted[j]}`}
								x1={x(t)}
								x2={x(t)}
								y1={y(predicted[j])}
								y2={y(t)}
								stroke={color}
								strokeWidth={1.35}
								opacity=".42"
							/>
						))}
						{actual.map((t, j) => (
							<circle
								key={`${t}-${predicted[j]}`}
								cx={x(t)}
								cy={y(predicted[j])}
								r={3.8}
								stroke={paper}
								strokeWidth={1}
								fill={color}
								opacity=".92"
							/>
						))}
					</>
				)}
			</Plot>
			<Readouts
				items={[
					["Features", String(counts[index]), ink],
					["MSE", mse, color],
					["RMSE (MPG)", fmt(Math.sqrt(scores[index]), 2), color],
				]}
			/>
		</FigureFrame>
	);
}
