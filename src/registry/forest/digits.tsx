import { useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import data from "@/registry/forest/digits.json";
import { Tex } from "@/registry/tex";
import { paper, pencil, primary } from "@/registry/visualization/colors";
import { Slider, StepArrow } from "@/registry/visualization/controls";
import { Canvas } from "@/registry/visualization/drawing";
import { fmt } from "@/registry/visualization/format";
import { Plot } from "@/registry/visualization/plot";
import { PlotLabel } from "@/registry/visualization/plot-label";
import { linePath, snap } from "@/registry/visualization/scale";

const { images, size } = data;
const total = images[0].predictions.length;
const misses = (n: number) =>
	images.filter((image) => Number(image.predictions[n - 1]) !== image.actual);
const correct = Array.from(
	{ length: total },
	(_, i) => size - misses(i + 1).length,
);
const percent = (n: number) => (100 * correct[n - 1]) / size;
const range = { min: 1, max: total, step: 1 };

function Accuracy({
	count,
	select,
}: {
	count: number;
	select: (n: number) => void;
}) {
	const score = percent(count);
	return (
		<Plot
			x={{ domain: [1, total], ticks: [1, 25, 50, 75, 100] }}
			y={{
				domain: [75, 102],
				ticks: [75, 80, 85, 90, 95, 100],
				format: (v) => `${v}\\%`,
			}}
			height={[236, 236]}
			margin={{ top: 8, right: 18, bottom: 28, left: 42 }}
			label={`Test accuracy for ${count} trees, ${fmt(score, 1)}%.`}
			pick={(at) => select(snap(at.x, range))}
			overlay={(frame) => (
				<PlotLabel
					frame={frame}
					x={frame.x(count) + (count > 76 ? -6 : 6)}
					y={frame.y(score) - 17}
					color={primary}
					anchor={count > 76 ? "end" : "start"}
				>
					{`${fmt(score, 1)}\\%`}
				</PlotLabel>
			)}
		>
			{({ x, y, bottom }) => {
				const points = correct.map((_, i) => ({
					x: x(i + 1),
					y: y(percent(i + 1)),
				}));
				return (
					<>
						<path
							d={linePath(points)}
							stroke={pencil}
							fill="none"
							strokeWidth={1.5}
						/>
						<path
							d={linePath(points.slice(0, count))}
							stroke={primary}
							fill="none"
							strokeWidth={2.5}
							strokeLinejoin="round"
						/>
						<path
							d={`M${x(count)} ${y(score)}V${bottom}`}
							stroke={primary}
							strokeDasharray="3 3"
						/>
						<circle
							cx={x(count)}
							cy={y(score)}
							r="5"
							fill={primary}
							stroke={paper}
							strokeWidth="2"
						/>
					</>
				);
			}}
		</Plot>
	);
}

function Gallery({
	count,
	width,
	page,
	move,
}: {
	count: number;
	width: number;
	page: number;
	move: (n: number) => void;
}) {
	const errors = misses(count);
	const capacity = width < 320 ? 3 : width < 500 ? 4 : 6;
	const last = Math.ceil(errors.length / capacity) - 1;
	const current = Math.min(last, page);
	const first = current * capacity;
	const visible = errors.slice(first, first + capacity);
	return (
		<>
			<div className="mt-3 flex items-center justify-between border-t py-2">
				<strong>
					<Tex>{errors.length}</Tex> mistakes
				</strong>
				<span className="text-xs text-muted-foreground">
					Actual → Predicted
				</span>
			</div>
			<div className="flex justify-between items-center">
				<StepArrow
					to="previous"
					label="Previous mistakes"
					disabled={!current}
					onClick={() => move(current - 1)}
				/>
				<div
					className="flex flex-1 justify-evenly gap-1 min-w-0"
					aria-live="polite"
				>
					{visible.map(({ pixels, actual, predictions }) => (
						<div
							key={pixels}
							className="text-center text-muted-foreground text-xs @lg:text-sm min-w-0"
						>
							<svg
								className="bg-foreground text-background dark:bg-card dark:text-foreground rounded mb-1 w-12 @lg:w-15 max-w-full"
								viewBox="0 0 8 8"
								shapeRendering="crispEdges"
								role="img"
								aria-label={`Handwritten ${actual} classified as ${predictions[count - 1]}`}
							>
								{Array.from(pixels, (v, pos) => ({ v, pos })).map(
									({ v, pos }) =>
										v === "0" ? null : (
											<rect
												key={pos}
												x={pos % 8}
												y={Math.floor(pos / 8)}
												width={1}
												height={1}
												fill="currentColor"
												opacity={Number.parseInt(v, 17) / 16}
											/>
										),
								)}
							</svg>
							<span aria-hidden="true">
								<Tex>{`${actual}\\to`}</Tex>{" "}
								<span className="text-foreground">
									<Tex>{`\\mathbf{${predictions[count - 1]}}`}</Tex>
								</span>
							</span>
						</div>
					))}
				</div>
				<StepArrow
					to="next"
					label="More mistakes"
					disabled={current === last}
					onClick={() => move(current + 1)}
				/>
			</div>
		</>
	);
}
export function Digits() {
	const [count, setCount] = useState(total);
	const [page, move] = useState(0);
	function select(n: number) {
		setCount(n);
		move(0);
	}
	return (
		<FigureFrame
			number={5}
			title="How many trees are enough?"
			resetLabel="Reset digit example"
			reset={() => select(total)}
			caption={`On the scikit-learn digits dataset, one tree gets $${correct[0]}$ of $${size}$ digits right. At $${total}$ trees, the forest gets $${correct[total - 1]}$ right. Move the slider to see which mistakes disappear and which ones persist.`}
		>
			<div className="mb-1 flex justify-between gap-2">
				<strong>Test accuracy</strong>
				<Tex>{`${correct[count - 1]}/${size}`}</Tex>
			</div>
			<Accuracy count={count} select={select} />
			<Slider
				label="Trees"
				{...range}
				value={count}
				format={String}
				valueText={`${count} trees, ${fmt(percent(count), 1)}% accuracy`}
				onChange={select}
			/>
			<Canvas>
				{(width) => (
					<Gallery width={width} count={count} page={page} move={move} />
				)}
			</Canvas>
		</FigureFrame>
	);
}
