import { useState } from "react";
import { results, testSize } from "@/registry/boosting/model";
import { FigureFrame } from "@/registry/figure-frame";
import { FigureLinks } from "@/registry/figure-links";
import { Tex } from "@/registry/tex";
import { blue, rose } from "@/registry/visualization/colors";
import { Options } from "@/registry/visualization/controls";
import { LeafWeight, Newton, Taylor } from "@/registry/xgboost/curves";
import { Gain } from "@/registry/xgboost/gain";

const green = "var(--illustration-3)";
const sketches = [
	<g key="steps">
		<path d="M5 5Q48 81 82 12" strokeWidth={2.2} />
		<path d="M15 21V46M35 41V46M46 44V48" opacity={0.65} />
		<circle cx={15} cy={21} r={3} fill="currentColor" />
		<circle cx={35} cy={41} r={3} fill={rose} stroke="none" />
		<circle cx={46} cy={44} r={3} fill={blue} stroke="none" />
	</g>,
	<g key="loss">
		<path d="M12 5Q23 45 80 45" strokeWidth={2.2} />
		<path
			d="M13 14Q50 60 79 31"
			strokeWidth={2.4}
			stroke={blue}
			strokeDasharray="5 4"
		/>
		<circle cx={36} cy={35} r={3} fill="currentColor" />
	</g>,
	<g key="leaves">
		<path d="M44 6v10H22v6 M44 16h22v6" />
		<path
			d="M6 24Q22 64 38 24 M50 24Q66 72 82 24"
			stroke={blue}
			strokeWidth={2.2}
		/>
		<circle cx={44} cy={6} r={3} fill="currentColor" />
		<circle cx={22} cy={44} r={3} fill="currentColor" />
		<circle cx={66} cy={48} r={3} fill="currentColor" />
	</g>,
	<g key="splits">
		<path d="M44 9v10 M44 29L21 41M44 29L67 41 M23 9L41 19M65 9L47 19" />
		<rect
			x={30}
			y={18}
			width={28}
			height={11}
			rx={3}
			fill="var(--background)"
		/>
		{[
			[23, 8],
			[44, 8],
			[15, 43],
			[26, 43],
		].map(([x, y]) => (
			<circle key={x} cx={x} cy={y} r={4} fill={rose} stroke="none" />
		))}
		{[
			[65, 8],
			[62, 43],
			[73, 43],
		].map(([x, y]) => (
			<rect
				key={x}
				x={x - 4}
				y={y - 4}
				width={8}
				height={8}
				rx={1}
				fill={blue}
				stroke="none"
			/>
		))}
	</g>,
	<g key="faces">
		{[blue, green, rose].map((color, j) =>
			[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
				<rect
					key={`${color}-${i * 10}`}
					x={5 + i * 9.9}
					y={9 + j * 13}
					width={7.6}
					height={8}
					rx={1}
					stroke="none"
					fill={i < [7, 6, 4][j] ? color : "var(--input)"}
				/>
			)),
		)}
	</g>,
];
const models = [
	results[0],
	{ name: "XGBoost", correct: 61, seconds: 15.1 },
	results[1],
];
const predictions = Array.from({ length: testSize }, (_, i) => i + 1);
function Faces() {
	const [mode, choose] = useState(0);
	return (
		<FigureFrame
			number={5}
			figureNumber={<Tex>{5}</Tex>}
			title="Recognizing faces"
			resetLabel="Reset model comparison"
			reset={() => choose(0)}
			caption={
				mode ? (
					<>
						On this split, training XGBoost took about <Tex>{11}</Tex> times as
						long as training the random forest. The scikit-learn gradient
						boosting fit took about <Tex>{42}</Tex> times as long as XGBoost.
					</>
				) : (
					<>
						XGBoost recognized <Tex>{18}</Tex> more faces than gradient boosting
						and <Tex>{12}</Tex> fewer than the random forest. Switch to training
						time to compare the cost of fitting each model.
					</>
				)
			}
			next={{ label: "Back to the first figure", target: 1 }}
		>
			<Options
				label="Model comparison"
				names={["Test accuracy", "Training time"]}
				active={mode}
				select={choose}
			/>
			<div className="flex justify-between">
				<strong>Olivetti faces</strong>
				<span className="text-muted-foreground">
					<Tex>{320}</Tex> train · <Tex>{testSize}</Tex> test
				</span>
			</div>
			{models.map(({ name, correct, seconds }, i) => {
				const color = [blue, green, rose][i];
				return (
					<div key={name} className="my-4 border-t pt-3">
						<div className="flex justify-between items-baseline gap-1 font-semibold">
							{name}
							<span className="text-base @xs:text-lg" style={{ color }}>
								<Tex>
									{mode
										? seconds === 636
											? "10\\,\\mathrm{min}\\;36\\,\\mathrm{s}"
											: `${seconds}\\,\\mathrm{s}`
										: `${((correct / testSize) * 100).toFixed(2)}\\%`}
								</Tex>
							</span>
						</div>
						{mode ? (
							<div aria-hidden="true" className="my-3 h-3 bg-input">
								<div
									className="h-full"
									style={{
										background: color,
										width: `${(100 * seconds) / results[1].seconds}%`,
									}}
								/>
							</div>
						) : (
							<div
								aria-hidden="true"
								className="my-2 grid grid-cols-20 gap-1 @lg:grid-cols-40"
							>
								{predictions.map((n) => (
									<span
										key={n}
										className="aspect-square rounded-xs"
										style={{
											background: n <= correct ? color : "var(--input)",
										}}
									/>
								))}
							</div>
						)}
						<div className="text-xs text-muted-foreground">
							{mode ? (
								<>
									<Tex>{seconds}</Tex> seconds per fit
								</>
							) : (
								<>
									<Tex>{correct}</Tex> correct · <Tex>{testSize - correct}</Tex>{" "}
									incorrect
								</>
							)}
						</div>
					</div>
				);
			})}
			<p className="text-xs text-muted-foreground">
				{mode ? (
					<>
						Mean time per fit over <Tex>{7}</Tex> runs in the original
						notebooks. Bars share a linear scale.
					</>
				) : (
					"Each square represents a test prediction, grouped by outcome. Filled squares count correct answers."
				)}
			</p>
		</FigureFrame>
	);
}

const views = {
	index: () => (
		<FigureLinks
			sketches={sketches}
			labels={[
				["Newton step", "Steps"],
				["Taylor series", "Loss"],
				["Leaf weights", "Leaves"],
				["Split gain", "Splits"],
				["Olivetti faces", "Faces"],
			]}
		/>
	),
	newton: Newton,
	taylor: Taylor,
	leaf: LeafWeight,
	gain: Gain,
	faces: Faces,
};
export type XGBoostView = keyof typeof views;
export default function XGBoost({ view }: { view: XGBoostView }) {
	const Figure = views[view];
	return <Figure />;
}
