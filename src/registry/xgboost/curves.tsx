import { useState } from "react";
import { Legend, Options } from "@/registry/boosting/controls";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import { blue, ink, rose } from "@/registry/tree/drawing";
import { noChestPain, patients } from "@/registry/tree/model";
import { fmt, Slider, signed } from "@/registry/xgboost/math";
import { leaf, loss, steps } from "@/registry/xgboost/model";
import { Plot } from "@/registry/xgboost/plot";

function Stats({ items }: { items: [string, string, string][] }) {
	return (
		<div className="my-3 grid grid-cols-3 text-center">
			{items.map(([label, value, color]) => (
				<div key={label}>
					<div className="text-xs text-muted-foreground @lg:text-sm">
						{label}
					</div>
					<div className="text-lg @lg:text-xl" style={{ color }}>
						<Tex>{value}</Tex>
					</div>
				</div>
			))}
		</div>
	);
}
function snap(x: number, min: number, max: number) {
	return Math.max(min, Math.min(max, Math.round(x * 20) / 20));
}

export function Newton() {
	const [s, set] = useState(-0.55);
	const { gradient, newton, quadratic } = steps(s);
	return (
		<FigureFrame
			number={1}
			figureNumber={<Tex>{1}</Tex>}
			title="Why does curvature matter?"
			resetLabel="Reset starting score"
			reset={() => set(-0.55)}
			caption={
				<>
					All <Tex>{6}</Tex> patients start at the same score. Gradient descent
					takes <Tex>{"7\\%"}</Tex> of the negative slope. Newton steps to the
					bottom of the dashed quadratic. The true minimum is near{" "}
					<Tex>{0.35}</Tex>.
				</>
			}
			next={{ label: "Explore the approximation" }}
		>
			<Legend
				items={[
					[ink, "Total loss"],
					[rose, "Gradient step"],
					[blue, "Newton step", "dash"],
				]}
			/>
			<Plot
				horizontal={[-1.1, 1.6, [-1, -0.5, 0, 0.5, 1, 1.5]]}
				vertical={[5.35, 13, [6, 8, 10, 12]]}
				title="Shared score"
				label={`Starting at ${fmt(s, 2)}, gradient descent moves to ${fmt(gradient, 2)} and Newton to ${fmt(newton, 2)}.`}
				curves={[
					[loss, ink],
					[quadratic, blue, "6 5"],
				]}
				dots={[
					[s, loss(s), ink, true],
					[gradient, loss(gradient), rose, true],
					[newton, quadratic(newton), blue, true],
				]}
				move={(v) => set(snap(v, -1, 1.45))}
			/>
			<Stats
				items={[
					["Start", fmt(s, 2), ink],
					["Gradient", fmt(gradient, 2), rose],
					["Newton", fmt(newton, 2), blue],
				]}
			/>
			<Slider
				name="Starting score"
				label="Starting score"
				min={-1}
				max={1.45}
				step={0.05}
				value={s}
				onChange={set}
			/>
		</FigureFrame>
	);
}

export function Taylor() {
	const [v, set] = useState(1);
	const [choice, choose] = useState(0);
	const y = choice ? -1 : 1;
	const truth = (t: number) => Math.exp(-y * t),
		approx = (t: number) => 1 - y * t + (t * t) / 2;
	const error = Math.abs(truth(v) - approx(v));
	return (
		<FigureFrame
			number={2}
			figureNumber={<Tex>{2}</Tex>}
			title="How local is local?"
			resetLabel="Reset Taylor series"
			reset={() => {
				set(1);
				choose(0);
			}}
			caption={
				<>
					Patient <Tex>{choice ? 4 : 3}</Tex> {choice ? "didn’t have" : "had"} a
					heart attack. Start at a score of <Tex>{0}</Tex>. The approximation
					matches the loss, slope and curvature there. Move the update away from{" "}
					<Tex>{0}</Tex> to see the gap grow.
				</>
			}
			next={{ label: "Group the patients" }}
		>
			<Options
				label="Patient"
				names={["3", "4"]}
				accessibleName={(id) =>
					id === "3" ? "Patient 3, +1" : "Patient 4, −1"
				}
				renderName={(id) => (
					<>
						Patient <Tex>{id}</Tex> · <Tex>{id === "3" ? "+1" : "-1"}</Tex>
					</>
				)}
				active={choice}
				select={choose}
			/>
			<Legend
				items={[
					[ink, "Exponential loss"],
					[blue, "Quadratic", "dash"],
				]}
			/>
			<Plot
				horizontal={[-1.65, 1.65, [-1.5, -1, -0.5, 0, 0.5, 1, 1.5]]}
				vertical={[0, 5.25, [0, 1, 2, 3, 4, 5]]}
				title="Update to the score"
				label={`True loss ${fmt(truth(v))}, approximation ${fmt(approx(v))}.`}
				curves={[
					[truth, ink],
					[approx, blue, "6 4"],
				]}
				dots={[
					[0, 1, ink],
					[v, truth(v), ink, true],
					[v, approx(v), blue],
				]}
				gap={[v, truth(v), approx(v), rose]}
				move={(x) => set(snap(x, -1.5, 1.5))}
			/>
			<Stats
				items={[
					["True loss", fmt(truth(v)), ink],
					["Quadratic", fmt(approx(v)), blue],
					["Abs. error", fmt(error), rose],
				]}
			/>
			<Slider
				name="Proposed update"
				label="Proposed update"
				min={-1.5}
				max={1.5}
				step={0.05}
				value={v}
				onChange={set}
			/>
		</FigureFrame>
	);
}

const groups = [patients, patients.filter((p) => p.values[0]), noChestPain];
export function LeafWeight() {
	const [lambda, set] = useState(1);
	const [choice, choose] = useState(0);
	const { rows, F, H, w, cost } = leaf(groups[choice], lambda);
	return (
		<FigureFrame
			number={3}
			figureNumber={<Tex>{3}</Tex>}
			title="What does one leaf predict?"
			resetLabel="Reset leaf weights"
			reset={() => {
				set(1);
				choose(0);
			}}
			caption={
				<>
					At a score of <Tex>{0}</Tex>, each circle contributes <Tex>{-1}</Tex>{" "}
					to <Tex>{"F_\\ell"}</Tex> and each square contributes <Tex>+1</Tex>.
					Here <Tex>{`F_\\ell=${F}`}</Tex> and <Tex>{`H_\\ell=${H}`}</Tex>.
					Increase <Tex>{"\\lambda"}</Tex> to pull the best weight toward{" "}
					<Tex>{0}</Tex>. The curve omits the constant leaf cost.
				</>
			}
			next={{ label: "Compare the splits" }}
		>
			<Options
				label="Patients in this leaf"
				names={["All", "Chest pain", "No pain"]}
				accessibleName={(name) => (name === "All" ? "All 6 patients" : name)}
				renderName={(name) =>
					name === "All" ? (
						<>
							All <Tex>{6}</Tex>
						</>
					) : (
						name
					)
				}
				active={choice}
				select={choose}
			/>
			<Legend
				items={[
					[rose, "Heart attack", "dot"],
					[blue, "No heart attack", "square"],
				]}
			/>
			<div className="flex justify-center items-center gap-1.5 mt-1 mb-4 text-xs text-muted-foreground @xs:gap-2 @xs:text-sm">
				{["All patients", "Chest pain", "No chest pain"][choice]}
				{rows.map((p) => (
					<span
						key={p.id}
						className={`grid size-6 @xs:size-7 place-items-center text-primary-foreground ${p.attack ? "rounded-full" : "rounded"}`}
						style={{ background: p.attack ? rose : blue }}
					>
						<Tex>{`\\mathbf{${p.id}}`}</Tex>
					</span>
				))}
			</div>
			<Plot
				horizontal={[-1.2, 1.2, [-1, -0.5, 0, 0.5, 1]]}
				vertical={[-1.8, 5.1, [-1, 0, 1, 2, 3, 4, 5]]}
				title="Leaf weight"
				label={`Minimum at ${signed(w)}. F = ${F}, H = ${H}.`}
				curves={[[cost, blue]]}
				dots={[[w, cost(w), blue, true]]}
			/>
			<div className="my-4 flex flex-wrap items-center justify-center gap-2 @xs:text-base">
				<Tex>{`\\displaystyle w_\\ell^*=-\\frac{${F < 0 ? `(${F})` : F}}{${H}+${fmt(lambda, 1)}}`}</Tex>
				<span className="text-primary">
					<Tex>{`\\approx ${signed(w)}`}</Tex>
				</span>
			</div>
			<Slider
				label={
					<>
						Weight penalty <Tex>{"\\lambda"}</Tex>
					</>
				}
				name="Weight penalty lambda"
				value={lambda}
				max={5}
				step={0.1}
				onChange={set}
			/>
		</FigureFrame>
	);
}
