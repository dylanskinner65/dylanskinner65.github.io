import { useState } from "react";
import { Key, Question, Strand, Token } from "@/registry/tree/drawing";
import { Caption, Heading, Toggle } from "@/registry/tree/figure-parts";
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
import { pencil } from "@/registry/visualization/colors";
import { Canvas, Drawing, Label } from "@/registry/visualization/drawing";

const three = (value: number) => value.toFixed(3);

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
								<g key={t.id} opacity={fade(t.id)}>
									<Strand
										path={t}
										attack={t.patient.attack}
										width={active === t.id ? 3.5 : small ? 2 : 2.5}
										opacity={active === t.id ? 1 : undefined}
									/>
									<Token patient={t.patient} at={t.start} r={r} />
									<Token patient={t.patient} at={t.home} r={r} />
								</g>
							))}
							<Label x={width / 2} y={11} color={pencil}>
								{second ? "No chest pain · 3 patients" : "All 6 patients"}
							</Label>
							<Question box={node}>{features[feature]}</Question>
							{groups.map((group, k) => (
								<g key={groupX[k]}>
									<Label
										x={groupX[k]}
										y={end + 30}
										size={small ? 13 : 14}
										weight={600}
									>
										{`${yes(!k)} · ${group.length}`}
									</Label>
									<Label x={groupX[k]} y={end + 50} color={pencil} mono>
										{`Gini ${three(impurity[k])}`}
									</Label>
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
	return (
		<>
			<Heading
				number={1}
				reset={() => {
					pin(null);
					setSecond(false);
					setFeature(0);
				}}
			>
				<Key />
				<Toggle
					label="Which question"
					options={["Root split", "Second split"]}
					value={second}
					change={change}
				/>
			</Heading>
			<SplitPlot
				key={String(second)}
				second={second}
				feature={feature}
				pinned={pinned}
				pin={pin}
			/>
			<p className="mt-2 mb-4 flex flex-wrap items-baseline justify-center gap-x-3 text-center text-xs @lg:text-sm">
				<strong className="w-full font-semibold @lg:w-auto">
					Weighted Gini
				</strong>
				<span className="font-mono text-muted-foreground">
					{groups
						.map((g, k) => `${g.length}/${rows.length} × ${three(impurity[k])}`)
						.join(" + ")}{" "}
					≈{" "}
					<strong className="font-semibold text-primary">{three(cost)}</strong>
				</span>
			</p>
			<fieldset
				aria-label="Compare features"
				className={`grid grid-cols-2 gap-1.5 ${second ? "@2xl:grid-cols-3 [&>:last-child]:col-span-2 @2xl:[&>:last-child]:col-span-1" : "@2xl:grid-cols-4"}`}
			>
				{options.map((k) => {
					const value = split(rows, k).cost;
					return (
						<button
							key={k}
							type="button"
							aria-pressed={k === feature}
							aria-label={`${features[k]}, weighted Gini ${three(value)}`}
							onClick={() => setFeature(k)}
							className="min-h-11 rounded-md border px-2 py-1.5 text-left text-xs text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:text-primary @lg:px-2.5 @lg:py-2 @lg:text-sm"
						>
							<span className="flex items-baseline justify-between gap-1">
								<span className="font-medium">{features[k]}</span>
								<span className="font-mono text-xs">{three(value)}</span>
							</span>
							{/* The scale ends at 0.5, the most impure two classes can be. */}
							<span className="mt-1.5 block h-1.5 rounded-xs bg-foreground/10">
								<span
									className="block h-full rounded-xs bg-current"
									style={{ width: `${value * 200}%` }}
								/>
							</span>
						</button>
					);
				})}
			</fieldset>
			<Caption number={1}>
				{second
					? cost === best
						? "Both “Male” and “Exercises” separate these three patients perfectly. Each has zero impurity. The article chooses “Exercises”."
						: "Splitting on “Smokes” leaves patients 3 and 6 together, with different outcomes. Its weighted Gini is 1/3, so “Male” and “Exercises” are better."
					: feature === 0
						? "Lower is better. Chest pain gives the lowest weighted Gini, 2/9. The “Yes” group is pure, but the “No” group still mixes outcomes."
						: `Splitting on “${features[feature]}” gives a weighted Gini of ${three(cost)}. Compare that with 0.222 for chest pain. Lower is better.`}
			</Caption>
		</>
	);
}
