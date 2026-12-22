import { Box, Orbit, Pause, Play, Scan, StepForward } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	caption,
	experiment,
	format,
	METHODS,
	STEPS,
	type View,
} from "@/registry/descent/model";
import { Landscape, LossPlot, Swatch } from "@/registry/descent/plots";

const settings = {
	surface: { number: 1, title: "Gradient descent", parameter: 0.7, step: 108 },
	momentum: {
		number: 2,
		title: "Heavy ball and gradient descent",
		parameter: 0.7,
		step: 112,
	},
	compare: {
		number: 3,
		title: "Comparing all three methods",
		parameter: -6.2,
		step: 104,
	},
};

function Parameter({
	view,
	value,
	change,
}: {
	view: View;
	value: number;
	change: (value: number) => void;
}) {
	const alpha = view === "surface";
	if (view === "compare")
		return (
			<div className="flex flex-wrap items-center justify-between gap-2 py-3">
				<span className="text-muted-foreground">
					Starting <i>x</i>, with <i>y</i> fixed at 5
				</span>
				<fieldset
					aria-label="Starting x"
					className="flex w-full gap-2 @lg:w-auto"
				>
					{[-6.3, -6.2, -6.1].map((x) => (
						<button
							type="button"
							key={x}
							aria-pressed={value === x}
							className="min-h-11 flex-1 rounded-md border bg-card px-3 font-mono hover:border-primary focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary @lg:min-w-20"
							onClick={() => change(x)}
						>
							{x.toFixed(1).replace("-", "−")}
						</button>
					))}
				</fieldset>
			</div>
		);
	return (
		<label className="flex items-center gap-3 py-1 @lg:gap-4">
			<span className="shrink-0 @lg:w-38">
				{alpha ? "Step size" : "Momentum"} <i>{alpha ? "α" : "β"}</i>
			</span>
			<input
				className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
				type="range"
				min={alpha ? 0.1 : 0}
				max={alpha ? 2 : 0.9}
				step={alpha ? 0.1 : 0.05}
				value={value}
				onChange={(e) => change(e.target.valueAsNumber)}
			/>
			<span className="min-w-10 text-right font-mono text-primary @lg:w-44">
				{value.toFixed(alpha ? 1 : 2)}
			</span>
		</label>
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
	const [width, setWidth] = useState(0);
	const ref = useRef<HTMLElement>(null);
	const paths = useMemo(() => experiment(view, parameter), [view, parameter]);
	const plot = { paths, step, hidden, width };
	const single = view === "surface";
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		// Size both plots before the first paint, including the loss chart.
		setWidth(el.clientWidth);
		const resize = new ResizeObserver(([entry]) =>
			setWidth(Math.round(entry.contentRect.width)),
		);
		resize.observe(el);
		const visibility = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) setPlaying(false);
		});
		visibility.observe(el);
		return () => {
			resize.disconnect();
			visibility.disconnect();
		};
	}, []);

	const complete = step === STEPS;
	useEffect(() => {
		if (!playing) return;
		if (complete) {
			setPlaying(false);
			return;
		}
		const timer = window.setInterval(
			() => setStep((n) => Math.min(n + 1, STEPS)),
			60,
		);
		const pause = () => {
			if (document.hidden) setPlaying(false);
		};
		document.addEventListener("visibilitychange", pause);
		return () => {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", pause);
		};
	}, [playing, complete]);

	function toggle(i: number) {
		if (hidden.includes(i)) setHidden(hidden.filter((n) => n !== i));
		else if (hidden.length === paths.length - 1) setHidden([]);
		else setHidden([...hidden, i]);
	}

	return (
		<figure
			ref={ref}
			aria-label={config.title}
			className="@container border-t text-sm"
		>
			{single ? (
				<div className="flex items-center justify-between gap-2 pt-3">
					<div className="flex rounded-lg bg-muted p-0.5">
						{([true, false] as const).map((mode) => (
							<button
								type="button"
								key={String(mode)}
								className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-xs font-medium hover:text-primary focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-card @sm:px-4 @sm:text-sm"
								aria-pressed={tilted === mode}
								onClick={() => setTilted(mode)}
							>
								{mode ? (
									<Box className="hidden size-4 @sm:block" />
								) : (
									<Scan className="hidden size-4 @sm:block" />
								)}
								{mode ? "Surface" : "Contours"}
							</button>
						))}
					</div>
					<span className="flex items-center gap-1.5 text-xs text-muted-foreground @sm:text-sm">
						{tilted ? (
							<>
								<Orbit className="hidden size-4 @xs:block" />
								Drag to rotate
							</>
						) : (
							"Top view"
						)}
					</span>
				</div>
			) : (
				<Parameter view={view} value={parameter} change={setParameter} />
			)}
			{width > 0 && <Landscape {...plot} tilted={tilted} />}
			{!single && (
				<div className="flex items-start justify-evenly gap-1 pt-2 pb-4">
					{paths.map((path, i) => (
						<button
							type="button"
							className="flex min-h-11 flex-col items-start gap-1 rounded-md hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-[pressed=false]:text-muted-foreground aria-[pressed=false]:line-through @2xl:flex-row @2xl:items-center @2xl:gap-3 @2xl:px-2"
							key={METHODS[i]}
							aria-pressed={!hidden.includes(i)}
							onClick={() => toggle(i)}
						>
							<span className="flex flex-col items-start gap-1 text-xs font-medium @lg:flex-row @lg:items-center @lg:gap-2 @lg:text-sm">
								<Swatch index={i} />
								{METHODS[i]}
							</span>
							<span className="font-mono tabular-nums @lg:text-base">
								{format(path[step].value)}
							</span>
						</button>
					))}
				</div>
			)}
			{width > 0 && view === "compare" && <LossPlot {...plot} />}
			<div
				className={`flex flex-wrap items-center justify-between gap-x-2 py-2 @lg:gap-x-4 ${single ? "" : "border-t"}`}
			>
				<div className="flex items-center gap-1 @lg:w-38 @lg:gap-2">
					<Button
						type="button"
						className="h-11 w-19 gap-1 px-1 text-xs has-[>svg]:px-1 @lg:w-24 @lg:text-sm"
						onClick={() => {
							if (complete || preview.current) setStep(0);
							preview.current = false;
							setPlaying(!playing);
						}}
					>
						{playing ? <Pause /> : <Play />}
						{playing ? "Pause" : complete ? "Replay" : "Play"}
					</Button>
					<Button
						type="button"
						className="size-11 aria-disabled:opacity-50"
						variant="ghost"
						size="icon"
						aria-label="Next step"
						title="Next step"
						aria-disabled={complete}
						onClick={() => {
							if (!complete) {
								setPlaying(false);
								preview.current = false;
								setStep(step + 1);
							}
						}}
					>
						<StepForward />
					</Button>
				</div>
				<input
					type="range"
					aria-label="Iteration"
					className="order-first h-11 w-full min-w-0 cursor-pointer accent-primary @lg:order-none @lg:flex-1"
					min="0"
					max={STEPS}
					value={step}
					onChange={(e) => {
						setPlaying(false);
						preview.current = false;
						setStep(e.target.valueAsNumber);
					}}
				/>
				<span className="flex items-center justify-between gap-2 whitespace-nowrap font-mono text-xs tabular-nums @xs:gap-4 @sm:text-sm">
					<span className="min-w-[8ch] text-right">Step {step}</span>
					{single && (
						<span className="min-w-[9ch] text-right text-[var(--illustration-3)]">
							f = {format(paths[0][step].value)}
						</span>
					)}
				</span>
			</div>
			{single && (
				<Parameter view={view} value={parameter} change={setParameter} />
			)}
			<figcaption className="space-y-1 border-t pt-3 text-sm leading-relaxed text-muted-foreground">
				<div>
					<strong className="font-semibold text-foreground">
						Figure {config.number}.
					</strong>{" "}
					{caption(view, parameter, paths, step, hidden)}
				</div>
				<div>
					{single
						? "Start (−6.2, 5) · Change the step size to see how far the point travels."
						: view === "momentum"
							? "Start (−6.2, 5) · Step size 0.7 · Try momentum of 0.5 and 0.7."
							: "Step size 0.7 · Momentum 0.7 · Select a method to hide or show its path."}
				</div>
				{view === "compare" && (
					<div>
						The interactive figures use the test function with a coefficient of
						23. The original notebook uses 13.
					</div>
				)}
			</figcaption>
		</figure>
	);
}
