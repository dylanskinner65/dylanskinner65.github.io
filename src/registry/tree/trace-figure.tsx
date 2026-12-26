import { useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import { BranchLabels, Leaf } from "@/registry/tree/diagrams";
import {
	Branch,
	behind,
	outcomes,
	Question,
	Token,
	Traveler,
} from "@/registry/tree/drawing";
import {
	curve,
	route,
	tracePath,
	treeLayout,
	type XY,
} from "@/registry/tree/layout";
import {
	classify,
	features,
	newPatient,
	outcome,
	type Patient,
	patients,
	yes,
} from "@/registry/tree/model";
import { ink } from "@/registry/visualization/colors";
import { Options, StepArrow } from "@/registry/visualization/controls";
import { Canvas, Drawing } from "@/registry/visualization/drawing";
import { calm } from "@/registry/visualization/interaction";
import { Legend } from "@/registry/visualization/legend";
import { MathText } from "@/registry/visualization/math-text";

const everyone = [...patients, newPatient];
const members = [0, 1, 2].map((leaf) =>
	patients.filter((p) => classify(p).leaf === leaf),
);

function caption(patient: Patient) {
	if (patient.id === 7)
		return "The new patient follows the same path as patient $3$. The tree predicts a heart attack from just one training example.";
	const { leaf } = classify(patient);
	if (leaf === 0)
		return "Patients $1$, $2$ and $5$ have chest pain and share the same outcome. This branch needs no further split.";
	if (leaf === 1)
		return "Patients $4$ and $6$ both exercise. The second split puts them together in a leaf where neither had a heart attack.";
	return "Patient $3$ takes the “No” branch twice. Just one training example determines the prediction here. Try patient $7$.";
}

function Trace({
	width,
	patient,
	moving,
	arrive,
}: {
	width: number;
	patient: Patient;
	moving: boolean;
	arrive: () => void;
}) {
	const layout = treeLayout(width, true, true);
	const path = tracePath(patient);
	const { leaf, attack } = classify(patient);
	const r = 11.5;
	const group = (i: number) =>
		i === leaf && patient === newPatient
			? [...members[i], newPatient]
			: members[i];
	const home = (i: number, id: number): XY => {
		const { x, y } = layout.leaves[i];
		const ids = group(i).map((p) => p.id);
		return [x + (ids.indexOf(id) - (ids.length - 1) / 2) * 33, y + 45];
	};
	const lit = [layout.enter, ...path.map((i) => layout.branches[i])];
	const answers = path
		.map((i) => `${features[i < 2 ? 0 : 3]} ${yes(!(i % 2))}`)
		.join(", then ");
	return (
		<Drawing
			width={width}
			height={layout.height}
			label={`Patient ${patient.id}: ${answers}. The tree predicts ${outcome(attack).toLowerCase()}.`}
		>
			{layout.branches.map((line) => (
				<Branch key={line.to[0]} d={curve(line)} />
			))}
			{lit.map((line) => (
				<Branch key={`${patient.id}-${line.to.join()}`} d={curve(line)} lit />
			))}
			<BranchLabels layout={layout} lit={path} />
			{layout.leaves.map((box, i) => (
				<Leaf
					key={box.x}
					box={box}
					attack={i !== 1}
					lit={i === leaf}
					small={layout.small}
				>
					{group(i)
						.filter((p) => !moving || p !== patient)
						.map((p) => (
							<Token
								key={p.id}
								patient={p}
								at={home(i, p.id)}
								r={r}
								state={p === patient ? "new" : "full"}
							/>
						))}
				</Leaf>
			))}
			<Token patient={patient} at={layout.start} r={13} />
			{moving && (
				<Traveler
					key={patient.id}
					d={`${route([{ ...layout.enter, from: layout.start }, ...lit.slice(1)])}L${home(leaf, patient.id).join(" ")}`}
					done={arrive}
				>
					{(at) => (
						<Token
							patient={patient}
							at={at}
							r={r}
							covered={behind(at, [layout.root, layout.second])}
						/>
					)}
				</Traveler>
			)}
			<Question box={layout.root} active>
				{features[0]}
			</Question>
			{layout.second && (
				<Question box={layout.second} active={leaf > 0}>
					{features[3]}
				</Question>
			)}
		</Drawing>
	);
}

export function TraceFigure() {
	const [{ id, moving }, setState] = useState({ id: 7, moving: false });
	const patient = everyone[id - 1];
	// Choosing the current patient again replays their path.
	const go = (next: number) => setState({ id: next, moving: !calm() });
	return (
		<FigureFrame
			number={2}
			title="Follow a patient"
			resetLabel="Reset patient"
			reset={() => setState({ id: 7, moving: false })}
			caption={caption(patient)}
		>
			<Legend items={[...outcomes, [ink, "New patient", "diamond"]]} />
			<Canvas max={760}>
				{(width) => (
					<Trace
						width={width}
						patient={patient}
						moving={moving}
						arrive={() => setState((s) => ({ ...s, moving: false }))}
					/>
				)}
			</Canvas>
			<p className="mt-4 mb-2 text-center text-xs text-muted-foreground @xs:text-sm">
				<strong className="font-semibold text-foreground">
					<MathText>{`Patient $${id}$${id === 7 ? " (new)" : ""}`}</MathText>
				</strong>{" "}
				· Chest pain: {yes(patient.values[0])} · Exercises:{" "}
				{yes(patient.values[3])}
			</p>
			<div className="mx-auto flex max-w-lg items-center gap-1.5">
				{/* A phone needs this room for the patients themselves. */}
				<div className="hidden @xs:block">
					<StepArrow
						to="previous"
						label="Previous patient"
						disabled={id === 1}
						onClick={() => go(id - 1)}
					/>
				</div>
				<Options
					flush
					label="Choose a patient"
					names={everyone.map((p) => `$${p.id}$`)}
					accessibleName={(_, i) => `Patient ${everyone[i].id}`}
					active={id - 1}
					select={(i) => go(i + 1)}
				/>
				<div className="hidden @xs:block">
					<StepArrow
						to="next"
						label="Next patient"
						disabled={id === 7}
						onClick={() => go(id + 1)}
					/>
				</div>
			</div>
		</FigureFrame>
	);
}
