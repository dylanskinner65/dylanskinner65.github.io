import { Box, Pause, Play, Scan } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	caption,
	experiment,
	format,
	METHODS,
	STEPS,
	type View,
} from "@/registry/descent/model";
import { Landscape, LossPlot, styles } from "@/registry/descent/plots";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import { green } from "@/registry/visualization/colors";
import { Options, Slider, StepArrow } from "@/registry/visualization/controls";
import { fmt } from "@/registry/visualization/format";
import { calm } from "@/registry/visualization/interaction";
import { Swatch } from "@/registry/visualization/legend";
import { MathText } from "@/registry/visualization/math-text";
import {
	RotationControls,
	useRotation,
} from "@/registry/visualization/rotation";

const settings = {
	surface: {
		number: 1,
		title: "Gradient descent",
		parameter: 0.7,
		step: 108,
		note: "Start $(-6.2,5)$ · Change the step size to see how far the point travels.",
	},
	momentum: {
		number: 2,
		title: "Heavy ball and gradient descent",
		parameter: 0.7,
		step: 112,
		note: "Start $(-6.2,5)$ · Step size $0.7$ · Try momentum of $0.5$ and $0.7$.",
	},
	compare: {
		number: 3,
		title: "Comparing all three methods",
		parameter: -6.2,
		step: 104,
		note: "Step size $0.7$ · Momentum $0.7$ · Select a method to hide or show its path. The interactive figures use the test function with a coefficient of $23$. The original notebook uses $13$.",
	},
};
const starts = [-6.3, -6.2, -6.1];

function Parameter({
	view,
	value,
	change,
}: {
	view: View;
	value: number;
	change: (value: number) => void;
}) {
	if (view === "compare")
		return (
			<div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
				<span className="text-xs text-muted-foreground @xs:text-sm">
					<MathText>Starting $x$, with $y$ fixed at $5$</MathText>
				</span>
				<div className="flex w-full @lg:w-64">
					<Options
						flush
						label="Starting x"
						names={starts.map((x) => `$${x.toFixed(1)}$`)}
						active={starts.indexOf(value)}
						select={(i) => change(starts[i])}
					/>
				</div>
			</div>
		);
	const alpha = view === "surface";
	return (
		<Slider
			label={
				<span>
					<MathText>
						{alpha ? "Step size $\\alpha$" : "Momentum $\\beta$"}
					</MathText>
				</span>
			}
			name={alpha ? "Step size alpha" : "Momentum beta"}
			min={alpha ? 0.1 : 0}
			max={alpha ? 2 : 0.9}
			step={alpha ? 0.1 : 0.05}
			format={(v) => fmt(v, alpha ? 1 : 2)}
			value={value}
			onChange={change}
		/>
	);
}

export default function DescentFigure({ view }: { view: View }) {
	const config = settings[view];
	const [parameter, setParameter] = useState(config.parameter);
	const [step, setStep] = useState(config.step);
	// A still partway through the run shows the forks before the reader presses Play.
	const preview = useRef(true);
	const [playing, setPlaying] = useState(false);
	const [hidden, setHidden] = useState<number[]>([]);
	const [tilted, setTilted] = useState(view === "surface");
	// It turns apart from the run: either can play, pause or reset alone.
	const rotation = useRotation({ initialAngle: 197, fixedTilt: true });
	const ref = useRef<HTMLDivElement>(null);
	const paths = useMemo(() => experiment(view, parameter), [view, parameter]);
	const plot = { paths, step, hidden };
	const single = view === "surface";
	const complete = step === STEPS;

	useEffect(() => {
		const el = ref.current;
		if (!playing || !el) return;
		if (complete) {
			setPlaying(false);
			return;
		}
		const timer = window.setInterval(
			() => setStep((n) => Math.min(n + 1, STEPS)),
			60,
		);
		// Stop when nobody can see it.
		const pause = () => {
			if (document.hidden) setPlaying(false);
		};
		document.addEventListener("visibilitychange", pause);
		const visibility = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) setPlaying(false);
		});
		visibility.observe(el);
		return () => {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", pause);
			visibility.disconnect();
		};
	}, [playing, complete]);

	function go(next: number) {
		setPlaying(false);
		preview.current = false;
		setStep(next);
	}
	function play() {
		// Without motion, go straight to where the run ends.
		if (calm()) return go(complete ? 0 : STEPS);
		if (complete || preview.current) setStep(0);
		preview.current = false;
		setPlaying(!playing);
	}
	function toggle(i: number) {
		if (hidden.includes(i)) setHidden(hidden.filter((n) => n !== i));
		else if (hidden.length === paths.length - 1) setHidden([]);
		else setHidden([...hidden, i]);
	}

	return (
		<div ref={ref}>
			<FigureFrame
				number={config.number}
				title={config.title}
				resetLabel={`Reset ${config.title}`}
				reset={() => {
					go(config.step);
					preview.current = true;
					setParameter(config.parameter);
					setHidden([]);
					setTilted(single);
					rotation.reset();
				}}
				announce={!playing}
				caption={caption(view, parameter, paths, step, hidden)}
				details={
					<p className="mt-1.5 text-pretty">
						<MathText>{config.note}</MathText>
					</p>
				}
			>
				{single ? (
					<Options
						label="View"
						names={["Surface", "Contours"]}
						renderName={(name) => (
							<span className="inline-flex items-center gap-2">
								{name === "Surface" ? (
									<Box aria-hidden="true" className="hidden size-4 @sm:block" />
								) : (
									<Scan
										aria-hidden="true"
										className="hidden size-4 @sm:block"
									/>
								)}
								{name}
							</span>
						)}
						active={tilted ? 0 : 1}
						select={(i) => setTilted(i === 0)}
					/>
				) : (
					<Parameter view={view} value={parameter} change={setParameter} />
				)}
				<Landscape {...plot} rotation={tilted ? rotation : undefined} />
				{single &&
					(tilted ? (
						<RotationControls rotation={rotation} />
					) : (
						// As tall as the controls, so changing the view moves nothing.
						<p className="flex min-h-11 items-center text-xs text-muted-foreground @sm:text-sm">
							Top view
						</p>
					))}
				{!single && (
					<div className="flex items-start justify-evenly gap-1 pt-2 pb-3">
						{paths.map((path, i) => (
							<button
								type="button"
								className="flex min-h-11 cursor-pointer flex-col items-start justify-center gap-1 rounded-md px-1 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-[pressed=false]:text-muted-foreground aria-[pressed=false]:line-through @2xl:flex-row @2xl:items-center @2xl:gap-3 @2xl:px-2"
								key={METHODS[i]}
								aria-label={`${METHODS[i]}, ${format(path[step].value)}`}
								aria-pressed={!hidden.includes(i)}
								onClick={() => toggle(i)}
							>
								<span className="flex flex-col items-start gap-1 text-xs font-medium @lg:flex-row @lg:items-center @lg:gap-2 @lg:text-sm">
									<Swatch {...styles[i]} />
									{METHODS[i]}
								</span>
								<span className="@lg:text-base">
									<Tex>{format(path[step].value)}</Tex>
								</span>
							</button>
						))}
					</div>
				)}
				{view === "compare" && <LossPlot {...plot} select={go} />}
				<div
					className={`flex flex-wrap items-center gap-x-2 py-1 @lg:gap-x-4 ${single ? "" : "border-t"}`}
				>
					<div className="w-full @lg:order-1 @lg:w-auto @lg:flex-1">
						<Slider
							label="Step"
							name="Step"
							max={STEPS}
							step={1}
							value={step}
							format={String}
							onChange={go}
						/>
					</div>
					<Button
						type="button"
						className="h-11 w-24 text-xs @xs:text-sm"
						onClick={play}
					>
						{playing ? (
							<Pause aria-hidden="true" />
						) : (
							<Play aria-hidden="true" />
						)}
						{playing ? "Pause" : complete ? "Replay" : "Play"}
					</Button>
					<StepArrow
						to="next"
						label="Next step"
						disabled={complete}
						onClick={() => go(step + 1)}
					/>
					{single && (
						<span
							className="ml-auto min-w-20 text-right @lg:order-2 @lg:text-base"
							style={{ color: green }}
						>
							<Tex>{`f=${format(paths[0][step].value)}`}</Tex>
						</span>
					)}
				</div>
				{single && (
					<Parameter view={view} value={parameter} change={setParameter} />
				)}
			</FigureFrame>
		</div>
	);
}
