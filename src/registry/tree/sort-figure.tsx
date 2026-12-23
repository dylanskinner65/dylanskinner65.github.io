import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Branch,
	blue,
	Canvas,
	calm,
	Drawing,
	ink,
	Label,
	Mark,
	pencil,
	Question,
	rose,
	rule,
	Strand,
	Token,
	Traveler,
} from "@/registry/tree/drawing";
import { bottom, curve, route, sortLayout } from "@/registry/tree/layout";
import {
	attacks,
	features,
	names,
	type Patient,
	patients,
	yes,
} from "@/registry/tree/model";

const total = patients.length;
const people = (n: number) => `${n} ${n === 1 ? "patient" : "patients"}`;

type Step = {
	count: number;
	/** The patient whose route is lit. Null shows every route, or none at 0. */
	fresh: number | null;
	moving: boolean;
};
const finished: Step = { count: total, fresh: null, moving: false };

function summary(groups: readonly (readonly Patient[])[]) {
	return groups
		.map(
			(g, k) =>
				`${yes(!k)} tray: patients ${names(g)}, ${attacks(g)} with a heart attack and ${g.length - attacks(g)} without.`,
		)
		.join(" ");
}

function Trays({
	width,
	step: { count, fresh, moving },
	arrive,
	go,
}: {
	width: number;
	step: Step;
	arrive: () => void;
	go: (count: number) => void;
}) {
	const layout = sortLayout(width, count, true, fresh);
	const { node, r, small, trayW, trayX, trayY, head, rowH, inline } = layout;
	const patient = fresh === null ? undefined : patients[fresh - 1];
	const lit = patient && layout.single(patient);
	const side = patient ? (patient.values[0] ? 0 : 1) : null;
	const pad = small ? 11 : 16;
	// A travelling patient is counted when they reach their tray.
	const settled = (group: readonly Patient[]) =>
		group.filter((p) => !moving || p.id !== fresh);
	return (
		<>
			<Drawing
				width={width}
				height={layout.height}
				label={`Chest pain split with ${count} of ${total} patients sorted. ${summary(layout.groups)}`}
			>
				{fresh === null && count === total
					? layout.strands.map((path) => (
							<Strand
								key={path.id}
								path={path}
								attack={patients[path.id - 1].attack}
							/>
						))
					: trayX.map((x, k) => (
							<Branch
								key={x}
								d={curve({
									from: [layout.exits[k], bottom(node)],
									to: [x, trayY],
								})}
							/>
						))}
				{lit?.lines.map((line) => (
					<Branch key={line.from[1]} d={curve(line)} lit />
				))}
				{patients.map((p) => (
					<Token
						key={p.id}
						patient={p}
						at={[layout.startX(p.id), layout.startY]}
						r={r}
						state={
							p.id > count
								? "unseen"
								: fresh === null || p.id === fresh
									? "full"
									: "ghost"
						}
					/>
				))}
				{layout.groups.map((group, k) => {
					const left = trayX[k] - trayW / 2;
					const right = left + trayW - pad;
					return (
						<g key={trayX[k]}>
							<rect
								x={left + 1}
								y={trayY}
								width={trayW - 2}
								height={head + rowH * 2 + 2}
								rx={9}
								fill="var(--card)"
								stroke={k === side ? ink : rule}
								strokeWidth={k === side ? 1.5 : 1}
							/>
							<Label
								x={left + pad}
								y={trayY + 19}
								size={small ? 15 : 16}
								anchor="start"
								weight={600}
							>
								{yes(!k)}
							</Label>
							<Label x={right} y={trayY + 19} anchor="end" color={pencil}>
								{people(settled(group).length)}
							</Label>
							{[true, false].map((attack, j) => {
								const y = trayY + head + j * rowH;
								const line = y + (inline ? rowH / 2 : 14);
								return (
									<g key={String(attack)}>
										<path d={`M${left + pad} ${y}H${right}`} stroke={rule} />
										<Mark
											x={left + pad + 4.5}
											y={line}
											r={4.5}
											attack={attack}
											fill={attack ? rose : blue}
										/>
										<Label
											x={left + pad + 15}
											y={line}
											size={small ? 12 : 13}
											anchor="start"
											color={pencil}
										>
											{attack ? "Heart attack" : "No heart attack"}
										</Label>
										<Label
											x={right}
											y={line}
											size={small ? 15 : 17}
											anchor="end"
											weight={600}
											mono
										>
											{settled(group).filter((p) => p.attack === attack).length}
										</Label>
									</g>
								);
							})}
							{settled(group).map((p) => (
								<Token
									key={p.id}
									patient={p}
									at={layout.home(p)}
									r={r}
									state={p.id === fresh ? "new" : "full"}
								/>
							))}
						</g>
					);
				})}
				{moving && patient && lit && (
					<Traveler
						key={fresh}
						d={`${route([{ ...lit.lines[0], from: [layout.startX(patient.id), layout.startY] }, lit.lines[1]])}L${layout.home(patient).join(" ")}`}
						done={arrive}
					>
						<Token patient={patient} at={[0, 0]} r={r} />
					</Traveler>
				)}
				<Question box={node} active={fresh !== null}>
					{features[0]}
				</Question>
			</Drawing>
			<fieldset aria-label="Go to a patient">
				{patients.map(({ id }) => (
					<button
						key={id}
						type="button"
						aria-label={`Patient ${id}, ${id > count ? "not sorted yet" : id === fresh ? "current" : "sorted"}`}
						aria-current={id === fresh ? "step" : undefined}
						onClick={() => go(id)}
						className="absolute h-11 -translate-1/2 rounded-lg hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-ring"
						style={{
							left: layout.startX(id),
							top: layout.startY,
							width: Math.min(48, layout.gap),
						}}
					/>
				))}
			</fieldset>
		</>
	);
}

/** The finished tree. It also replays the sort, one patient at a time. */
export function SortFigure() {
	const [step, setStep] = useState(finished);
	const { count, fresh } = step;
	function go(next: number) {
		if (next < 0 || next > total) return;
		const forward = next === count + 1 || (count === total && next === 1);
		setStep({
			count: next,
			fresh: next || null,
			moving: forward && !calm(),
		});
	}
	const patient = fresh === null ? undefined : patients[fresh - 1];
	// aria-disabled keeps keyboard focus on a button that has nothing left to do.
	const all = count === total && fresh === null;
	return (
		<>
			<Canvas>
				{(width) => (
					<Trays
						width={width}
						step={step}
						go={go}
						arrive={() => setStep((s) => ({ ...s, moving: false }))}
					/>
				)}
			</Canvas>
			<div className="mt-4 flex items-center gap-1.5 @lg:gap-2">
				<Button
					type="button"
					variant="outline"
					className="size-11 aria-disabled:opacity-50"
					aria-label="Back one patient"
					aria-disabled={count === 0}
					onClick={() => go(count - 1)}
				>
					<ChevronLeft aria-hidden="true" />
				</Button>
				<Button
					type="button"
					className="h-11 min-w-29 px-3 @xs:min-w-32"
					onClick={() => go(count === total ? 1 : count + 1)}
				>
					{count === total ? "Step through" : `Add patient ${count + 1}`}
				</Button>
				<div className="ml-auto flex [&>button]:text-xs @xs:[&>button]:text-sm">
					<Button
						type="button"
						variant="link"
						className="h-11 px-1 aria-disabled:opacity-50 @xs:px-2 @lg:px-3"
						aria-disabled={all}
						onClick={() => setStep(finished)}
					>
						Show all
					</Button>
					<Button
						type="button"
						variant="link"
						className="h-11 px-1 aria-disabled:opacity-50 @xs:px-2 @lg:px-3"
						aria-disabled={count === 0}
						onClick={() => go(0)}
					>
						Restart
					</Button>
				</div>
			</div>
			<p
				className="mt-3 min-h-[2lh] text-sm text-muted-foreground @lg:min-h-[1lh]"
				aria-live="polite"
				aria-atomic="true"
			>
				{patient ? (
					<>
						<Strong>
							Patient {patient.id} of {total}
						</Strong>{" "}
						· Chest pain: <Strong>{yes(patient.values[0])}</Strong> · Heart
						attack: <Strong>{yes(patient.attack === true)}</Strong>
					</>
				) : all ? (
					<>
						<Strong>All {total} patients are sorted.</Strong> Step through to
						add them one at a time.
					</>
				) : (
					<>
						<Strong>No patients are sorted yet.</Strong> Add patient 1 to begin.
					</>
				)}
			</p>
		</>
	);
}

function Strong({ children }: { children: React.ReactNode }) {
	return <strong className="font-semibold text-foreground">{children}</strong>;
}
