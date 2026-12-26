import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BranchLabels, Leaf } from "@/registry/tree/diagrams";
import {
	Branch,
	Key,
	Question,
	Token,
	Traveler,
} from "@/registry/tree/drawing";
import { Caption, Heading } from "@/registry/tree/figure-parts";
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
import { Canvas, Drawing } from "@/registry/visualization/drawing";
import { calm } from "@/registry/visualization/interaction";

const everyone = [...patients, newPatient];
const members = [0, 1, 2].map((leaf) =>
	patients.filter((p) => classify(p).leaf === leaf),
);

function caption(patient: Patient) {
	if (patient.id === 7)
		return "The new patient follows the same path as patient 3. The tree predicts a heart attack from just one training example.";
	const { leaf } = classify(patient);
	if (leaf === 0)
		return "Patients 1, 2 and 5 have chest pain and share the same outcome. This branch needs no further split.";
	if (leaf === 1)
		return "Patients 4 and 6 both exercise. The second split puts them together in a leaf where neither had a heart attack.";
	return "Patient 3 takes the “No” branch twice. Just one training example determines the prediction here. Try patient 7.";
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
					<Token patient={patient} at={[0, 0]} r={r} />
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
	function go(next: number) {
		if (next >= 1 && next <= 7) setState({ id: next, moving: !calm() });
	}
	return (
		<>
			<Heading number={2} reset={() => setState({ id: 7, moving: false })}>
				<Key>
					<span className="inline-flex items-center gap-1.5">
						<svg viewBox="0 0 14 14" aria-hidden="true" className="size-3">
							<path
								d="M7 1L13 7L7 13L1 7Z"
								fill="none"
								stroke="var(--foreground)"
								strokeWidth="1.5"
								strokeDasharray="3 2"
							/>
						</svg>
						New patient
					</span>
				</Key>
			</Heading>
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
					Patient {id}
					{id === 7 && " (new)"}
				</strong>{" "}
				· Chest pain: {yes(patient.values[0])} · Exercises:{" "}
				{yes(patient.values[3])}
			</p>
			<div className="mx-auto flex max-w-lg justify-center gap-0.5 @xs:gap-1">
				<Button
					type="button"
					variant="ghost"
					className="h-11 w-7 px-0 aria-disabled:opacity-50 has-[>svg]:px-0 @xs:w-9"
					aria-label="Previous patient"
					aria-disabled={id === 1}
					onClick={() => go(id - 1)}
				>
					<ChevronLeft aria-hidden="true" />
				</Button>
				<fieldset
					aria-label="Choose a patient"
					className="flex min-w-0 flex-1 gap-0.5 @xs:gap-1"
				>
					{everyone.map((p) => (
						<button
							key={p.id}
							type="button"
							aria-label={`Patient ${p.id}`}
							aria-pressed={p.id === id}
							onClick={() => go(p.id)}
							className={`h-11 min-w-0 flex-1 rounded-md border text-sm font-medium text-primary hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground ${p.id === 7 ? "border-dashed border-muted-foreground" : "border-transparent bg-muted"}`}
						>
							{p.id}
						</button>
					))}
				</fieldset>
				<Button
					type="button"
					variant="ghost"
					className="h-11 w-7 px-0 aria-disabled:opacity-50 has-[>svg]:px-0 @xs:w-9"
					aria-label="Next patient"
					aria-disabled={id === 7}
					onClick={() => go(id + 1)}
				>
					<ChevronRight aria-hidden="true" />
				</Button>
			</div>
			<Caption number={2}>{caption(patient)}</Caption>
		</>
	);
}
