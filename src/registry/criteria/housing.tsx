import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	digits,
	features,
	fullMask,
	rankings,
	sample,
} from "@/registry/criteria/model";
import { FigureFrame } from "@/registry/figure-frame";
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

export function Housing() {
	const [index, setIndex] = useState(0);
	const [mask, setMask] = useState(fullMask);
	const { criterion, points, best } = rankings[index];
	const selected = points[mask];
	const { rank } = selected;
	const color = criterion === "BIC" ? orange : blue;
	const caption =
		mask === fullMask
			? "This is the full California housing model from the Python example. Try removing population. Does fitting one fewer coefficient lower the score?"
			: mask === best.mask
				? "Both criteria prefer this seven-feature model. Dropping population lowers AIC by $1.30$ and BIC by $9.23$. Restore all eight features and switch criteria to compare the gaps."
				: `This model ranks $${rank}$ out of $256$ by ${criterion}. Each column shows models with the same number of features. Lower dots are better.`;
	return (
		<FigureFrame
			number={3}
			title="Which housing model wins?"
			resetLabel="Restore full model and AIC"
			reset={() => {
				setMask(fullMask);
				setIndex(0);
			}}
			caption={caption}
			details={
				<Workings>
					<p>
						We fitted every subset of the <Tex>8</Tex> predictors to the same{" "}
						<Tex>{"20{,}640"}</Tex> California census block groups. Each fit
						includes an intercept, even when no features are selected.
					</p>
					<Equation>{`\\begin{aligned}\\Delta\\mathrm{${criterion}}&=${selected.score.toFixed(3)}-${best.score.toFixed(3)}\\\\&\\approx ${fmt(selected.gap, 2)}\\end{aligned}`}</Equation>
					<p>
						Each dot is one model. Nearby dots spread sideways within a column
						so you can see overlapping scores. To show small and large gaps
						together, height is proportional to{" "}
						<Tex>{`\\log_{10}(1+\\Delta\\mathrm{${criterion}})`}</Tex>. The
						labels give the actual point differences. These are model selection
						scores, not out-of-sample errors.
					</p>
					<div className="grid grid-cols-2 gap-x-5">
						{Object.keys(sample)
							.slice(0, features.length)
							.map((v, j) => (
								<div
									key={v}
									className="border-t py-1 flex gap-2 items-center text-xs"
								>
									{mask & (1 << j) ? (
										<Check size={14} />
									) : (
										<span className="w-3.5" />
									)}
									<code>{v}</code>
								</div>
							))}
					</div>
				</Workings>
			}
		>
			<Options
				names={["AIC", "BIC"]}
				label="Score models by"
				active={index}
				select={setIndex}
			/>
			<Legend
				items={[
					[pencil, "All models", "dot"],
					[green, "Best", "square"],
					[color, "Selected", "ring"],
				]}
			/>
			<div className="text-xs text-muted-foreground font-medium mt-1">
				Points above the best {criterion} · lower is better
			</div>
			<Plot
				label={`Comparing all 256 models by ${criterion}. Selected model rank ${rank}`}
				x={{
					domain: [-0.26, 8.26],
					ticks: [0, 1, 2, 3, 4, 5, 6, 7, 8],
					title: "Number of features",
				}}
				y={{
					domain: [-0.21, 4.62],
					ticks: [0, 3, 10, 100, 1000, 10000].map((v) => Math.log10(v + 1)),
					format: (v) => digits(Math.round(10 ** v - 1)),
				}}
				height={[219, 252]}
				margin={{ left: 45, right: 12, top: 6, bottom: 44 }}
			>
				{({ x, y, width }) => (
					<>
						{points.map((r) => (
							<circle
								key={r.mask}
								cx={x(r.x)}
								cy={y(r.height)}
								r={width < 465 ? 1.85 : 2.5}
								fill={pencil}
								opacity={0.66}
							/>
						))}
						<rect
							x={x(best.x) - 4.8}
							y={y(0) - 4.8}
							width={9.6}
							height={9.6}
							fill={green}
							stroke={paper}
							strokeWidth={1.3}
						/>
						<circle
							cx={x(selected.x)}
							cy={y(selected.height)}
							r={7.1}
							stroke={paper}
							strokeWidth={5}
							fill="none"
						/>
						<circle
							cx={x(selected.x)}
							cy={y(selected.height)}
							r={7.1}
							stroke={color}
							strokeWidth={2.5}
							fill="none"
						/>
						{rank > 1 && (
							<circle
								cx={x(selected.x)}
								cy={y(selected.height)}
								r={3.6}
								fill={color}
							/>
						)}
					</>
				)}
			</Plot>
			<Readouts
				items={[
					[criterion, fmt(selected.score, 2), color],
					["Gap", fmt(selected.gap, 2), ink],
					["Rank", `${rank}\\,/\\,256`, rank === 1 ? green : ink],
				]}
			/>
			<div className="flex items-center justify-between border-t text-xs @xs:text-sm">
				<strong className="font-semibold">Include features</strong>
				<Button
					variant="ghost"
					size="sm"
					className="h-11"
					onClick={() => setMask(mask === best.mask ? fullMask : best.mask)}
				>
					<span className="text-primary">
						{mask === best.mask ? "Restore all" : "Show best"}
					</span>
				</Button>
			</div>
			<div className="grid grid-cols-2 @sm:grid-cols-4 gap-1.5">
				{features.map((label, j) => {
					const on = !!(mask & (1 << j));
					return (
						<Button
							variant={on ? "secondary" : "flat-outline"}
							size="sm"
							aria-pressed={on}
							key={label}
							className="h-11"
							onClick={() => setMask(mask ^ (1 << j))}
						>
							{on ? <Check size={14} /> : <Plus size={14} />}
							{label}
						</Button>
					);
				})}
			</div>
		</FigureFrame>
	);
}
