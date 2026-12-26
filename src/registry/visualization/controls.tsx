import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useId } from "react";
import { Button } from "@/components/ui/button";
import { Tex } from "@/registry/tex";
import { fmt } from "@/registry/visualization/format";

/** A few exclusive choices in one row. */
export function Options({
	label,
	names,
	renderName,
	accessibleName,
	active,
	select,
}: {
	label: string;
	names: string[];
	accessibleName?: (name: string) => string;
	renderName?: (name: string) => ReactNode;
	active: number;
	select: (i: number) => void;
}) {
	return (
		<fieldset
			aria-label={label}
			className="mb-3 flex gap-0.5 rounded-lg bg-muted p-1"
		>
			{names.map((name, i) => (
				<button
					type="button"
					key={name}
					aria-label={accessibleName?.(name)}
					aria-pressed={active === i}
					onClick={() => select(i)}
					className="min-h-11 flex-1 cursor-pointer rounded-md px-0.5 text-xs font-medium text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:text-foreground @xs:text-sm"
				>
					{renderName?.(name) ?? name}
				</button>
			))}
		</fieldset>
	);
}

/** A continuous parameter with its value alongside. */
export function Slider({
	label,
	name,
	value,
	min = 0,
	max,
	step,
	format = (v) => fmt(v, 2),
	onChange,
}: {
	label: ReactNode;
	/** The spoken name. Needed when the label contains maths. */
	name?: string;
	value: number;
	min?: number;
	max: number;
	step: number;
	/** The value as KaTeX. */
	format?: (v: number) => string;
	onChange: (v: number) => void;
}) {
	const id = useId();
	return (
		<div className="flex items-center gap-2 text-xs @xs:text-sm">
			<label htmlFor={id}>{label}</label>
			<input
				id={id}
				aria-label={name}
				type="range"
				min={min}
				max={max}
				step={step}
				value={value}
				onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
				className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
			/>
			<output htmlFor={id} className="w-12 text-right text-primary">
				<Tex>{format(value)}</Tex>
			</output>
		</div>
	);
}

/** Moves through numbered steps. The last step offers to start over. */
export function Stepper({
	value,
	min = 0,
	max,
	onChange,
	text,
	previous,
	next,
	slider,
}: {
	value: number;
	min?: number;
	max: number;
	onChange: (n: number) => void;
	/** Where the reader is, such as "Round 3". */
	text: string;
	/** The spoken name of the back button. */
	previous: string;
	/** What the main button does, such as "Add tree". */
	next: string;
	/** The spoken name of a slider over every step. Leave out for a short run. */
	slider?: string;
}) {
	return (
		<div className="mt-2 flex items-center gap-1.5 @xs:gap-3">
			<Button
				type="button"
				variant="secondary"
				size="icon"
				className="size-11"
				aria-label={previous}
				aria-disabled={value === min}
				onClick={() => value > min && onChange(value - 1)}
			>
				<ChevronLeft aria-hidden="true" />
			</Button>
			<span className="font-mono text-xs @xs:text-sm">{text}</span>
			{slider && (
				<input
					type="range"
					aria-label={slider}
					className="min-w-0 h-11 flex-1 cursor-pointer accent-primary"
					min={min}
					max={max}
					value={value}
					onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
				/>
			)}
			<Button
				type="button"
				className="ml-auto h-11 text-xs @xs:text-sm"
				onClick={() => onChange(value === max ? min : value + 1)}
			>
				{value === max ? "Restart" : next}
				<ChevronRight aria-hidden="true" />
			</Button>
		</div>
	);
}

type Key = [
	color: string,
	label: string,
	mark?: "dot" | "ring" | "square" | "dash",
];
/** Names every series. Series also differ in shape or dash, not only colour. */
export function Legend({
	items,
	renderLabel,
}: {
	items: Key[];
	/** Needed when a label contains maths. */
	renderLabel?: (label: string) => ReactNode;
}) {
	return (
		<div className="flex flex-wrap justify-center items-center gap-x-2 gap-y-1 @xs:gap-x-5 text-xs @lg:text-sm text-muted-foreground my-1 min-h-9">
			{items.map(([color, label, mark]) => (
				<span key={label} className="inline-flex items-center gap-1">
					<svg width="17" height="14" aria-hidden="true">
						{mark === "square" ? (
							<rect x={4} y={2} width={10} height={10} rx={1} fill={color} />
						) : mark === "dot" ? (
							<circle cx={8} cy={7} r={4.5} fill={color} />
						) : mark === "ring" ? (
							<circle
								cx={8}
								cy={7}
								r={4}
								fill="none"
								stroke={color}
								strokeWidth={2.2}
							/>
						) : (
							<path
								d="M0 7H17"
								stroke={color}
								strokeWidth="2.5"
								strokeDasharray={mark === "dash" ? "4 3" : undefined}
							/>
						)}
					</svg>
					{renderLabel?.(label) ?? label}
				</span>
			))}
		</div>
	);
}

/** The numbers behind the current view, each in the ink of its mark. */
export function Readouts({
	items,
	renderLabel,
	fitted,
}: {
	items: [label: string, value: string, color: string][];
	/** Needed when a label contains maths. */
	renderLabel?: (label: string) => ReactNode;
	/** Size each column to its value, for an equation beside a short number. */
	fitted?: boolean;
}) {
	return (
		<div
			className={`my-3 grid grid-flow-col text-center ${fitted ? "auto-cols-max justify-around" : "auto-cols-fr"}`}
		>
			{items.map(([label, value, color]) => (
				<div key={label}>
					<div className="text-xs text-muted-foreground @lg:text-sm">
						{renderLabel?.(label) ?? label}
					</div>
					<div className="text-lg @lg:text-xl" style={{ color }}>
						<Tex>{value}</Tex>
					</div>
				</div>
			))}
		</div>
	);
}
