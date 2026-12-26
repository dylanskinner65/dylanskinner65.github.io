import { type ReactNode, useState } from "react";
import { testSize } from "@/registry/boosting/model";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import { rule } from "@/registry/visualization/colors";
import { Options } from "@/registry/visualization/controls";
import { fmt } from "@/registry/visualization/format";
import { MathText } from "@/registry/visualization/math-text";

export type Model = {
	name: string;
	color: string;
	correct: number;
	seconds: number;
};

const squares = Array.from({ length: testSize }, (_, i) => i + 1);
const duration = (seconds: number) =>
	seconds < 60
		? `${seconds}\\,\\mathrm{s}`
		: `${Math.floor(seconds / 60)}\\,\\mathrm{min}\\;${seconds % 60}\\,\\mathrm{s}`;

/** Models compared on the same test faces, by accuracy and by training time. */
export function FaceComparison({
	models,
	captions,
}: {
	models: readonly Model[];
	captions: { accuracy: ReactNode; time: ReactNode };
}) {
	const [tab, setTab] = useState(0);
	const time = tab === 1;
	const slowest = Math.max(...models.map((m) => m.seconds));
	return (
		<FigureFrame
			number={5}
			title="Recognizing faces"
			resetLabel="Reset model comparison"
			reset={() => setTab(0)}
			caption={time ? captions.time : captions.accuracy}
			next={{ label: "Back to the first figure", target: 1 }}
		>
			<Options
				label="Model comparison"
				names={["Test accuracy", "Training time"]}
				active={tab}
				select={setTab}
			/>
			<div className="flex justify-between">
				<strong>Olivetti faces</strong>
				<span className="text-muted-foreground">
					<MathText>{`$320$ train · $${testSize}$ test`}</MathText>
				</span>
			</div>
			{models.map(({ name, color, correct, seconds }) => (
				<div key={name} className="my-4 border-t pt-3">
					<div className="flex justify-between items-baseline gap-1 font-semibold">
						{name}
						<span className="text-base @xs:text-lg" style={{ color }}>
							<Tex>
								{time
									? duration(seconds)
									: `${fmt((100 * correct) / testSize, 2)}\\%`}
							</Tex>
						</span>
					</div>
					{time ? (
						<div aria-hidden="true" className="my-3 h-3 bg-input">
							<div
								className="h-full"
								style={{
									background: color,
									width: `${(100 * seconds) / slowest}%`,
								}}
							/>
						</div>
					) : (
						<div
							aria-hidden="true"
							className="my-2 grid grid-cols-20 gap-1 @lg:grid-cols-40"
						>
							{squares.map((n) => (
								<span
									key={n}
									className="aspect-square rounded-xs"
									style={{ background: n <= correct ? color : rule }}
								/>
							))}
						</div>
					)}
					<div className="text-xs text-muted-foreground">
						<MathText>
							{time
								? `$${seconds}$ seconds per fit`
								: `$${correct}$ correct · $${testSize - correct}$ incorrect`}
						</MathText>
					</div>
				</div>
			))}
			<p className="text-xs text-muted-foreground">
				<MathText>
					{time
						? "Mean time per fit over $7$ runs in the original notebooks. Bars share a linear scale."
						: "Each square represents a test prediction, grouped by outcome. Filled squares count correct answers."}
				</MathText>
			</p>
		</FigureFrame>
	);
}
