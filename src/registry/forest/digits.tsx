import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import data from "@/registry/forest/digits.json";
import { Frame } from "@/registry/forest/parts";
import { pencil, rule } from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";

const { images, size } = data;
const total = images[0].predictions.length;
const misses = (n: number) =>
	images.filter((image) => Number(image.predictions[n - 1]) !== image.actual);
const correct = Array.from(
	{ length: total },
	(_, i) => size - misses(i + 1).length,
);
const percent = (n: number) => (100 * correct[n - 1]) / size;
const primary = "var(--primary)";
function Plot({ w, count }: { w: number; count: number }) {
	const x = (n: number) => 40 + ((w - 58) * (n - 1)) / (total - 1);
	const y = (v: number) => 206 - (v - 75) * 7;
	const score = percent(count);
	const points = correct.map((_, i) => `${x(i + 1)},${y(percent(i + 1))}`);
	return (
		<Drawing
			width={w}
			height={236}
			label={`Test accuracy for ${count} trees, ${score.toFixed(1)}%.`}
		>
			{[75, 80, 85, 90, 95, 100].map((v) => (
				<g key={v}>
					<path
						d={`M40 ${y(v)}H${w - 18}`}
						stroke={rule}
						strokeDasharray="3 4"
					/>
					<Label x={34} y={y(v)} anchor="end" mono size={12} color={pencil}>
						{v}%
					</Label>
				</g>
			))}
			{[1, 25, 50, 75, 100].map((n) => (
				<Label x={x(n)} y={225} mono size={12} color={pencil} key={n}>
					{n}
				</Label>
			))}
			<polyline
				points={points.join(" ")}
				stroke={pencil}
				fill="none"
				strokeWidth={1.5}
			/>
			<polyline
				points={points.slice(0, count).join(" ")}
				stroke={primary}
				fill="none"
				strokeWidth={2.5}
				strokeLinejoin="round"
			/>
			<path
				d={`M${x(count)} ${y(score)}V206`}
				stroke={primary}
				strokeDasharray="3 3"
			/>
			<circle
				cx={x(count)}
				cy={y(score)}
				r="5"
				fill={primary}
				stroke="var(--background)"
				strokeWidth="2"
			/>
			<Label
				x={x(count) + (count > 76 ? -6 : 6)}
				y={y(score) - 17}
				mono
				color={primary}
				anchor={count > 76 ? "end" : "start"}
			>
				{score.toFixed(1)}%
			</Label>
		</Drawing>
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
				<strong>{errors.length} mistakes</strong>
				<span className="text-xs text-muted-foreground">
					Actual → Predicted
				</span>
			</div>
			<div className="flex justify-between items-center">
				<Button
					type="button"
					variant="muted"
					size="icon"
					className="size-11 aria-disabled:opacity-40"
					aria-disabled={!current}
					aria-label="Previous mistakes"
					onClick={() => current && move(current - 1)}
				>
					<ChevronLeft aria-hidden="true" />
				</Button>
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
								{actual} →{" "}
								<strong className="text-foreground">
									{predictions[count - 1]}
								</strong>
							</span>
						</div>
					))}
				</div>
				<Button
					type="button"
					variant="muted"
					size="icon"
					className="size-11 aria-disabled:opacity-40"
					aria-disabled={current === last}
					aria-label="More mistakes"
					onClick={() => current < last && move(current + 1)}
				>
					<ChevronRight aria-hidden="true" />
				</Button>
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
		<Frame
			number={5}
			title="How many trees are enough?"
			reset={() => select(total)}
			caption={
				<>
					On the scikit-learn digits dataset, one tree gets {correct[0]} of{" "}
					{size} digits right. At {total} trees, the forest gets{" "}
					{correct[total - 1]} right. Move the slider to see which mistakes
					disappear and which ones persist.
				</>
			}
		>
			<div className="flex justify-between gap-2">
				<span>Test accuracy</span>
				<span className="font-mono">
					{correct[count - 1]} / {size}
				</span>
			</div>
			<Canvas>
				{(width) => (
					<>
						<Plot w={width} count={count} />
						<label className="flex items-center gap-2">
							<strong>Trees</strong>
							<input
								type="range"
								min={1}
								max={total}
								step={1}
								value={count}
								aria-label="Trees"
								aria-valuetext={`${count} trees, ${percent(count).toFixed(1)}% accuracy`}
								className="h-11 flex-1 min-w-0 cursor-pointer accent-primary"
								onChange={(e) => select(e.target.valueAsNumber)}
							/>
							<span className="font-mono w-8 text-right">{count}</span>
						</label>
						<Gallery width={width} count={count} page={page} move={move} />
					</>
				)}
			</Canvas>
		</Frame>
	);
}
