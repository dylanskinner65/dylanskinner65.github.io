import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useId } from "react";
import { Button } from "@/components/ui/button";
import { Tex } from "@/registry/tex";
import { pencil, primary } from "@/registry/visualization/colors";
import { fmt } from "@/registry/visualization/format";
import { MathText, spoken } from "@/registry/visualization/math-text";
import type { Range } from "@/registry/visualization/scale";

// Every name, label and value text below can hold maths between dollar signs.

/** A few exclusive choices in one row. */
export function Options({
	label,
	names,
	renderName,
	accessibleName,
	active,
	select,
	wrap,
	flush,
}: {
	label: string;
	names: readonly string[];
	/** The spoken name, when a name holds more maths than a number. */
	accessibleName?: (name: string, index: number) => string;
	renderName?: (name: string) => ReactNode;
	/** -1 when none of the choices is the current value. */
	active: number;
	select: (i: number) => void;
	/** Two columns on a phone, for four long names. */
	wrap?: boolean;
	/** No space below, for a row shared with something else. */
	flush?: boolean;
}) {
	return (
		<fieldset
			aria-label={label}
			className={`min-w-0 gap-0.5 rounded-lg bg-muted p-1 ${flush ? "flex-1" : "mb-3"} ${wrap ? "grid grid-cols-2 @xl:grid-cols-4" : "flex"}`}
		>
			{names.map((name, i) => (
				<button
					type="button"
					key={name}
					aria-label={accessibleName?.(name, i) ?? spoken(name)}
					aria-pressed={active === i}
					onClick={() => select(i)}
					className="min-h-11 flex-1 cursor-pointer rounded-md px-0.5 text-xs font-medium text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:text-foreground @xs:text-sm"
				>
					{renderName?.(name) ?? <MathText>{name}</MathText>}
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
	valueText,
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
	/** What a screen reader says for the value, when a number isn't enough. */
	valueText?: string;
	onChange: (v: number) => void;
}) {
	const id = useId();
	return (
		<div className="flex items-center gap-2 text-xs @xs:text-sm">
			<label htmlFor={id}>{label}</label>
			<input
				id={id}
				aria-label={name}
				aria-valuetext={valueText}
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

/** A 44px arrow that keeps keyboard focus when there is nowhere left to go. */
export function StepArrow({
	to,
	label,
	disabled,
	onClick,
}: {
	to: "previous" | "next";
	label: string;
	disabled: boolean;
	onClick: () => void;
}) {
	const Chevron = to === "previous" ? ChevronLeft : ChevronRight;
	return (
		<Button
			type="button"
			variant="secondary"
			size="icon"
			className="size-11 aria-disabled:opacity-50"
			aria-label={label}
			aria-disabled={disabled}
			onClick={() => !disabled && onClick()}
		>
			<Chevron aria-hidden="true" />
		</Button>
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
	restart = "Restart",
	restartAt = min,
	slider,
	children,
}: {
	value: number;
	min?: number;
	max: number;
	onChange: (n: number) => void;
	/** Where the reader is, such as "Round $3$". Leave out if the drawing says. */
	text?: string;
	/** The spoken name of the back button. */
	previous: string;
	/** What the main button does, such as "Add tree". */
	next: string;
	/** What the main button does on the last step, and where it goes. */
	restart?: string;
	restartAt?: number;
	/** The spoken name of a slider over every step. Leave out for a short run. */
	slider?: string;
	/** Another action or two, as link buttons. */
	children?: ReactNode;
}) {
	return (
		<div className="mt-2 flex items-center gap-1.5 @xs:gap-3">
			<StepArrow
				to="previous"
				label={previous}
				disabled={value === min}
				onClick={() => onChange(value - 1)}
			/>
			{text && (
				<span className="text-xs whitespace-nowrap @xs:text-sm">
					<MathText>{text}</MathText>
				</span>
			)}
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
			{children}
			<Button
				type="button"
				className="ml-auto h-11 text-xs @xs:text-sm"
				aria-label={spoken(value === max ? restart : next)}
				onClick={() => onChange(value === max ? restartAt : value + 1)}
			>
				<span>
					<MathText>{value === max ? restart : next}</MathText>
				</span>
				<ChevronRight aria-hidden="true" />
			</Button>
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
						{renderLabel?.(label) ?? <MathText>{label}</MathText>}
					</div>
					<div className="text-lg @lg:text-xl" style={{ color }}>
						<Tex>{value}</Tex>
					</div>
				</div>
			))}
		</div>
	);
}

/** Choices compared by one number each. The bars start at zero. */
export function BarOptions({
	label,
	hint,
	items,
	valueName,
	domain: [from, to],
	format = fmt,
	color = (_, active) => (active ? primary : pencil),
	active,
	select,
}: {
	label: string;
	/** What to look for, on the right above the bars. */
	hint: string;
	items: readonly { name: string; value: number }[];
	/** What the number is, for a screen reader. */
	valueName: string;
	domain: Range;
	/** The value as KaTeX. */
	format?: (v: number) => string;
	color?: (value: number, active: boolean) => string;
	active: number;
	select: (i: number) => void;
}) {
	const at = (v: number) => (100 * (v - from)) / (to - from);
	return (
		<fieldset className="border-t pt-3" aria-label={label}>
			<div className="mb-1 flex flex-wrap justify-between text-xs @lg:text-sm">
				<strong className="font-semibold">{label}</strong>
				<span className="text-muted-foreground">{hint}</span>
			</div>
			{items.map(({ name, value }, i) => (
				<button
					type="button"
					key={name}
					aria-label={`${name}, ${valueName} ${format(value)}`}
					aria-pressed={i === active}
					onClick={() => select(i)}
					className="grid min-h-11 w-full cursor-pointer grid-cols-[30%_1fr_26%] items-center gap-x-1 rounded-md px-1 text-left text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground @xs:text-sm @lg:px-2"
				>
					<span className="font-medium">{name}</span>
					<span
						aria-hidden="true"
						className="relative flex h-full items-center"
					>
						<span
							className="absolute inset-y-0 border-l border-muted-foreground"
							style={{ left: `${at(0)}%` }}
						/>
						<span
							className="absolute h-2.5 rounded-xs"
							style={{
								background: color(value, i === active),
								left: `${at(Math.min(0, value))}%`,
								width: `${Math.abs(at(value) - at(0))}%`,
							}}
						/>
					</span>
					<span className="text-right">
						<Tex>{format(value)}</Tex>
					</span>
				</button>
			))}
		</fieldset>
	);
}
