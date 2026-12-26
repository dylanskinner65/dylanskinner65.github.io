import { useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import { outcomes, Question, Strand, Token } from "@/registry/tree/drawing";
import { splitLayout } from "@/registry/tree/layout";
import {
	describeGroups,
	type Feature,
	features,
	noChestPain,
	outcome,
	patients,
	split,
	yes,
} from "@/registry/tree/model";
import { ink } from "@/registry/visualization/colors";
import { BarOptions, Options } from "@/registry/visualization/controls";
import { Canvas, Drawing } from "@/registry/visualization/drawing";
import { fmt } from "@/registry/visualization/format";
import { Legend } from "@/registry/visualization/legend";
import { MathLabel } from "@/registry/visualization/plot-label";

function SplitPlot({
	second,
	feature,
	pinned,
	pin,
}: {
	second: boolean;
	feature: Feature;
	pinned: number | null;
	pin: (id: number | null) => void;
}) {
	const [hovered, hover] = useState<number | null>(null);
	const rows = second ? noChestPain : patients;
	// Mouse and focus preview a patient. A click or tap keeps them highlighted.
	const active = hovered ?? pinned;
	return (
		<Canvas>
			{(width) => {
				const top = 45;
				const layout = splitLayout(width, rows, feature, top);
				const { tokens, groups, groupX, r, end, gap, node } = layout;
				const small = width < 500;
				const { impurity } = split(rows, feature);
				const fade = (id: number) =>
					active !== null && active !== id ? 0.3 : 1;
				return (
					<>
						<Drawing
							width={width}
							height={layout.height}
							label={`${features[feature]} split. ${describeGroups(groups, "group")}`}
						>
							{tokens.map((t) => (
								<g key={t.id}>
									<g opacity={fade(t.id)}>
										<Strand
											path={t}
											attack={t.patient.attack}
											width={active === t.id ? 3.5 : small ? 2 : 2.5}
											opacity={active === t.id ? 1 : undefined}
										/>
									</g>
									{[t.start, t.home].map((at) => (
										<Token
											key={at[1]}
											patient={t.patient}
											at={at}
											r={r}
											opacity={fade(t.id)}
										/>
									))}
								</g>
							))}
							<MathLabel x={width / 2} y={11} size={13}>
								{second ? "No chest pain · $3$ patients" : "All $6$ patients"}
							</MathLabel>
							<Question box={node}>{features[feature]}</Question>
							{groups.map((group, k) => (
								<g key={groupX[k]}>
									<MathLabel
										x={groupX[k]}
										y={end + 30}
										size={small ? 13 : 14}
										weight={600}
										color={ink}
									>
										{`${yes(!k)} · $\\mathbf{${group.length}}$`}
									</MathLabel>
									<MathLabel x={groupX[k]} y={end + 50} size={13}>
										{`Gini $${fmt(impurity[k])}$`}
									</MathLabel>
								</g>
							))}
						</Drawing>
						{tokens.map(({ id, patient, start, home }) => (
							<button
								key={id}
								type="button"
								aria-label={`Patient ${id}, ${features[feature]} ${yes(patient.values[feature])}, ${outcome(patient.attack === true)}`}
								aria-pressed={pinned === id}
								className="absolute h-11 -translate-1/2 rounded-md focus-visible:outline-2 focus-visible:outline-ring"
								style={{
									left: start[0],
									top: start[1],
									width: Math.min(44, gap),
								}}
								onPointerEnter={(e) => {
									if (e.pointerType === "mouse") hover(id);
								}}
								onPointerLeave={() => hover(null)}
								onFocus={(e) => {
									if (e.currentTarget.matches(":focus-visible")) hover(id);
								}}
								onBlur={() => hover(null)}
								onClick={() => pin(pinned === id ? null : id)}
								onKeyDown={(e) => {
									if (e.key !== "Escape") return;
									pin(null);
									hover(null);
								}}
							>
								{/* The same button also covers the patient's lower token. */}
								<span
									aria-hidden="true"
									className="absolute size-full"
									style={{ left: home[0] - start[0], top: home[1] - start[1] }}
								/>
							</button>
						))}
					</>
				);
			}}
		</Canvas>
	);
}

export function GiniFigure() {
	const [second, setSecond] = useState(false);
	const [feature, setFeature] = useState<Feature>(0);
	const [pinned, pin] = useState<number | null>(null);
	const rows = second ? noChestPain : patients;
	const options: Feature[] = second ? [1, 2, 3] : [0, 1, 2, 3];
	const { groups, impurity, cost } = split(rows, feature);
	function change(value: boolean) {
		if (value === second) return;
		pin(null);
		setSecond(value);
		setFeature(value ? 3 : 0);
	}
	const best = Math.min(...options.map((k) => split(rows, k).cost));
	const caption = second
		? cost === best
			? "Both “Male” and “Exercises” separate these three patients perfectly. Each has zero impurity. The article chooses “Exercises”."
			: "Splitting on “Smokes” leaves patients $3$ and $6$ together, with different outcomes. Its weighted Gini is $1/3$, so “Male” and “Exercises” are better."
		: feature === 0
			? "Lower is better. Chest pain gives the lowest weighted Gini, $2/9$. The “Yes” group is pure, but the “No” group still mixes outcomes."
			: `Splitting on “${features[feature]}” gives a weighted Gini of $${fmt(cost)}$. Compare that with $0.222$ for chest pain. Lower is better.`;
	return (
		<FigureFrame
			number={1}
			title="Which split wins?"
			resetLabel="Reset split comparison"
			reset={() => {
				pin(null);
				setSecond(false);
				setFeature(0);
			}}
			caption={caption}
		>
			<Options
				label="Which question"
				names={["Root split", "Second split"]}
				active={second ? 1 : 0}
				select={(i) => change(i === 1)}
			/>
			<Legend items={outcomes} />
			<SplitPlot
				key={String(second)}
				second={second}
				feature={feature}
				pinned={pinned}
				pin={pin}
			/>
			<p className="mt-2 mb-4 flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1 text-center @xs:text-base">
				<Tex>
					{`${groups
						.map(
							(g, k) =>
								`\\tfrac{${g.length}}{${rows.length}}\\times ${fmt(impurity[k])}`,
						)
						.join("+")}\\approx`}
				</Tex>
				<span className="text-primary">
					<Tex>{fmt(cost)}</Tex>
				</span>
			</p>
			<BarOptions
				label="Weighted Gini"
				hint="Lower is better"
				valueName="weighted Gini"
				// The most impure that two classes can be.
				domain={[0, 0.5]}
				items={options.map((k) => ({
					name: features[k],
					value: split(rows, k).cost,
				}))}
				active={options.indexOf(feature)}
				select={(i) => setFeature(options[i])}
			/>
		</FigureFrame>
	);
}
