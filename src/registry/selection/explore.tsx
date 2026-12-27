import { useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import { cars, predictors, regressions } from "@/registry/selection/model";
import { Tex } from "@/registry/tex";
import {
	blue,
	green,
	ink,
	orange,
	paper,
} from "@/registry/visualization/colors";
import { Options, Readouts } from "@/registry/visualization/controls";
import { fmt } from "@/registry/visualization/format";
import { Legend } from "@/registry/visualization/legend";
import { Plot } from "@/registry/visualization/plot";
import { curvePath } from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";

export function Explore() {
	const [column, setColumn] = useState(0);
	const { center, mileage, slope, min, max, correlation, predict } =
		regressions[column];
	const feature = predictors[column];
	const captions = [
		`Cars that weigh $1{,}000$ lb more average $${fmt(-1000 * slope, 2)}$ fewer MPG in the fitted model. What happens to that estimate when we account for the other features?`,
		`An extra $10$ horsepower corresponds to about $${fmt(-10 * slope, 2)}$ fewer MPG. Heavier cars also tend to have more powerful engines.`,
		`Later models tend to get better mileage. The fitted line rises by $${fmt(slope, 2)}$ MPG per model year.`,
	];
	return (
		<FigureFrame
			number={1}
			title="What predicts gas mileage?"
			resetLabel="Show weight"
			reset={() => setColumn(0)}
			caption={captions[column]}
			details={
				<Workings>
					Each point is one of the <Tex>{cars.length}</Tex> complete records.
					The line uses only {feature.label.toLowerCase()} to predict miles per
					gallon.
					<Equation>{`\\widehat{\\mathrm{MPG}}=${fmt(mileage, 2)}${slope > 0 ? "+" : ""}${fmt(slope, column === 0 ? 5 : 3)}(x-${fmt(center, 2)})`}</Equation>
				</Workings>
			}
		>
			<Options
				names={predictors.map((p) => p.label)}
				label="Choose a feature"
				active={column}
				select={setColumn}
			/>
			<Legend
				items={[
					[blue, "US", "dot"],
					[orange, "Europe", "square"],
					[green, "Asia", "ring"],
					[ink, "Linear fit"],
				]}
			/>
			<div className="text-xs text-muted-foreground font-medium mt-2">
				Miles per gallon
			</div>
			<Plot
				label={`${feature.label} and MPG for ${cars.length} cars. Correlation ${fmt(correlation, 2)}.`}
				x={feature}
				y={{ domain: [5, 50], ticks: [10, 20, 30, 40, 50] }}
				margin={{ right: 20 }}
				height={[249, 290]}
			>
				{({ x, y, width, top, bottom }) => (
					<>
						{cars.map((car) => {
							const cx = x(car.values[column]),
								cy = y(car.mpg),
								radius = width < 460 ? 2.6 : 3.4;
							if (car.origin === 1)
								return (
									<rect
										key={car.id}
										x={cx - radius}
										y={cy - radius}
										width={2 * radius}
										height={2 * radius}
										fill={orange}
										opacity=".65"
									/>
								);
							return (
								<circle
									key={car.id}
									cx={cx}
									cy={cy}
									r={radius}
									stroke={green}
									strokeWidth={car.origin === 2 ? 1.5 : 0}
									opacity={car.origin === 2 ? 0.78 : 0.55}
									fill={car.origin === 2 ? "none" : blue}
								/>
							);
						})}
						{[paper, ink].map((color) => (
							<path
								key={color}
								d={curvePath(min, max, x, (z) => y(predict(z)), top, bottom)}
								fill="none"
								stroke={color}
								strokeWidth={color === ink ? 2 : 5}
							/>
						))}
					</>
				)}
			</Plot>
			<Readouts
				items={[
					["Cars", String(cars.length), ink],
					["Correlation $r$", fmt(correlation, 2), blue],
					["$R^2$", fmt(correlation ** 2, 2), ink],
				]}
			/>
		</FigureFrame>
	);
}
