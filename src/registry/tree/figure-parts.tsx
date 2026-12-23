import { RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export const titles = [
	"Which split wins?",
	"Follow a patient",
	"When does a tree overfit?",
] as const;

export function Heading({
	number,
	reset,
	children,
}: {
	number: 1 | 2 | 3;
	reset: () => void;
	children: ReactNode;
}) {
	return (
		<>
			<div className="flex items-center justify-between gap-1 pt-3 @lg:pt-4">
				<h2
					id={`figure-${number}-heading`}
					className="font-serif text-xl leading-tight italic tracking-tight @xs:text-2xl @lg:text-3xl"
				>
					{titles[number - 1]}
				</h2>
				<Button
					type="button"
					variant="muted"
					size="xs"
					className="h-11"
					onClick={reset}
				>
					<RotateCcw aria-hidden="true" />
					Reset
				</Button>
			</div>
			<div className="mb-3 flex min-h-11 flex-wrap items-center justify-center gap-x-4 gap-y-2 @xl:justify-between">
				{children}
			</div>
		</>
	);
}

export function Toggle({
	label,
	options,
	value,
	change,
}: {
	label: string;
	options: readonly [string, string];
	value: boolean;
	change: (value: boolean) => void;
}) {
	return (
		<fieldset
			aria-label={label}
			className="flex w-full gap-0.5 rounded-lg bg-muted p-1 @xl:w-auto"
		>
			{options.map((option, i) => (
				<button
					key={option}
					type="button"
					aria-pressed={value === (i === 1)}
					onClick={() => change(i === 1)}
					className="min-h-11 flex-1 rounded-md px-3 text-xs font-medium whitespace-nowrap text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:text-foreground @lg:text-sm"
				>
					{option}
				</button>
			))}
		</fieldset>
	);
}

export function Caption({
	number,
	children,
}: {
	number: 1 | 2 | 3;
	children: ReactNode;
}) {
	return (
		<figcaption className="mt-4 border-t pt-3 text-sm leading-relaxed text-muted-foreground">
			<div
				className="max-w-[76ch] min-h-[4lh] text-pretty @xs:min-h-[3lh] @lg:min-h-[2lh]"
				aria-live="polite"
				aria-atomic="true"
			>
				<strong className="font-semibold text-foreground">
					Figure {number}.
				</strong>{" "}
				{children}
			</div>
		</figcaption>
	);
}
