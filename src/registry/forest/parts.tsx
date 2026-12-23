import { ArrowRight, RotateCcw, Shuffle } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { seeds } from "@/registry/forest/model";
import { useSession } from "@/registry/forest/session";
import { blue, Mark, rose } from "@/registry/tree/drawing";

export function jumpToFigure(number: number) {
	requestAnimationFrame(() => {
		const figure = document.getElementById(`figure-${number}`);
		figure?.focus({ preventScroll: true });
		figure?.scrollIntoView({ block: "start" });
	});
}

export function Frame({
	number,
	title,
	reset,
	children,
	caption,
	next,
}: {
	number: number;
	title: string;
	reset: () => void;
	children: ReactNode;
	caption: ReactNode;
	next?: { label: string; click?: () => void };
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
					aria-label={
						number === 5 ? "Reset digit example" : "Reset forest example"
					}
				>
					<RotateCcw aria-hidden="true" />
					<span className="hidden @xs:inline">Reset</span>
				</Button>
			</div>
			{children}
			<div className="mt-4 border-t pt-3 text-sm leading-relaxed text-muted-foreground">
				<div
					className="text-pretty"
					aria-live={focused ? "polite" : "off"}
					aria-atomic="true"
				>
					<strong className="font-semibold text-foreground">
						Figure {number}.
					</strong>{" "}
					{caption}
				</div>
				{next && (
					<button
						type="button"
						onClick={() => {
							next.click?.();
							jumpToFigure(number + 1);
						}}
						className="cursor-pointer inline-flex min-h-11 items-center gap-2 font-medium text-primary hover:underline"
					>
						{next.label}
						<ArrowRight aria-hidden="true" className="size-4" />
					</button>
				)}
			</div>
		</div>
	);
}

export function NewForest({
	finish,
}: {
	finish?: { label: string; click: () => void };
}) {
	const { state, restart } = useSession();
	return (
		<Button
			type="button"
			variant="link"
			size="sm"
			className="h-11 px-1 text-xs @xs:text-sm"
			onClick={
				finish?.click ?? (() => restart((state.example + 1) % seeds.length))
			}
		>
			{finish ? (
				finish.label
			) : (
				<>
					<Shuffle aria-hidden="true" />
					New forest
				</>
			)}
		</Button>
	);
}

export function Steps({
	count,
	total,
	verb,
	finish,
	update,
}: {
	count: number;
	total: number;
	verb: string;
	finish: string;
	update: (n: number) => void;
}) {
	const done = count === total;
	return (
		<div className="flex items-center justify-between gap-1 mt-3">
			<Button
				type="button"
				className="h-11 px-3"
				onClick={() => update(done ? 1 : count + 1)}
			>
				{done ? "Step through" : verb}
			</Button>
			<NewForest
				finish={
					done ? undefined : { label: finish, click: () => update(total) }
				}
			/>
		</div>
	);
}

export function Dot({
	value,
	large = false,
}: {
	value: boolean;
	large?: boolean;
}) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			className={large ? "size-6" : "size-2.5"}
		>
			<Mark x={12} y={12} r={12} attack={value} fill={value ? rose : blue} />
		</svg>
	);
}
