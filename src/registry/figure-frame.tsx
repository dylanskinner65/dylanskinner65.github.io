import { ArrowRight, RotateCcw } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tex } from "@/registry/tex";
import { MathText, spoken } from "@/registry/visualization/math-text";

export function jumpToFigure(number: number) {
	requestAnimationFrame(() => {
		const figure = document.getElementById(`figure-${number}`);
		figure?.focus({ preventScroll: true });
		figure?.scrollIntoView({ block: "start" });
	});
}

export function FigureFrame({
	resetLabel,
	number,
	title,
	reset,
	children,
	caption,
	figureNumber = <Tex>{number}</Tex>,
	details,
	announce = true,
	next,
}: {
	resetLabel: string;
	number: number;
	title: string;
	reset: () => void;
	children: ReactNode;
	/** Say what the figure shows right now. A string can hold $maths$. */
	caption: ReactNode;
	figureNumber?: ReactNode;
	details?: ReactNode;
	/** Turn this off while a figure plays, or every step is read out. */
	announce?: boolean;
	next?: { label: string; target?: number; click?: () => void };
}) {
	// A new sample changes several captions. Only announce the one being used.
	const [focused, setFocused] = useState(false);
	return (
		<div
			className="mx-auto max-w-190 pt-3 @lg:pt-4"
			onFocusCapture={() => setFocused(true)}
			onBlurCapture={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget))
					setFocused(false);
			}}
		>
			<div className="flex items-center justify-between gap-1 mb-2">
				<h2
					id={`figure-${number}-heading`}
					className="font-serif text-xl leading-tight italic tracking-tight @xs:text-2xl @lg:text-3xl"
				>
					{title}
				</h2>
				<Button
					type="button"
					className="h-11 min-w-11"
					variant="muted"
					size="xs"
					onClick={() => reset()}
					aria-label={resetLabel}
				>
					<RotateCcw aria-hidden="true" />
					<span className="hidden @xs:inline">Reset</span>
				</Button>
			</div>
			{children}
			<div className="mt-4 border-t pt-3 text-sm leading-relaxed text-muted-foreground">
				<div
					className="text-pretty"
					aria-live={focused && announce ? "polite" : "off"}
					aria-atomic="true"
				>
					<strong className="font-semibold text-foreground">
						Figure {figureNumber}.
					</strong>{" "}
					{typeof caption === "string" ? (
						<MathText>{caption}</MathText>
					) : (
						caption
					)}
				</div>
				{details}
				{next && (
					<button
						type="button"
						aria-label={spoken(next.label)}
						onClick={() => {
							next.click?.();
							jumpToFigure(next.target ?? number + 1);
						}}
						className="cursor-pointer inline-flex min-h-11 items-center gap-2 font-medium text-primary hover:underline"
					>
						<span>
							<MathText>{next.label}</MathText>
						</span>
						<ArrowRight aria-hidden="true" className="size-4" />
					</button>
				)}
			</div>
		</div>
	);
}
