import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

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
	renderName?: (name: string) => React.ReactNode;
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
export function Stepper({
	round,
	max,
	update,
	stumps = false,
}: {
	round: number;
	max: number;
	update: (n: number) => void;
	stumps?: boolean;
}) {
	const min = stumps ? 1 : 0;
	return (
		<div className="mt-2 flex items-center gap-1.5 @xs:gap-3">
			<Button
				type="button"
				variant="secondary"
				size="icon"
				className="size-11"
				aria-label={stumps ? "Previous stump" : "Previous round"}
				aria-disabled={round === min}
				onClick={() => round > min && update(round - 1)}
			>
				<ChevronLeft aria-hidden="true" />
			</Button>
			<span className="font-mono text-xs @xs:text-sm">
				Round {round}
				{stumps && ` of ${max}`}
			</span>
			{!stumps && (
				<input
					type="range"
					aria-label="Boosting round"
					className="min-w-0 h-11 flex-1 cursor-pointer accent-primary"
					min={0}
					max={max}
					value={round}
					onChange={(e) => update(e.currentTarget.valueAsNumber)}
				/>
			)}
			<Button
				type="button"
				className="ml-auto h-11 text-xs @xs:text-sm"
				onClick={() => update(round === max ? min : round + 1)}
			>
				{round === max ? "Restart" : stumps ? "Next stump" : "Add tree"}
				<ChevronRight aria-hidden="true" />
			</Button>
		</div>
	);
}

type Key = [color: string, label: string, mark?: "dot" | "square" | "dash"];
export function Legend({ items }: { items: Key[] }) {
	return (
		<div className="flex flex-wrap justify-center items-center gap-x-2 gap-y-1 @xs:gap-x-5 text-xs @lg:text-sm text-muted-foreground my-1 min-h-9">
			{items.map(([color, label, mark]) => (
				<span key={label} className="inline-flex items-center gap-1">
					<svg width="17" height="14" aria-hidden="true">
						{mark === "square" ? (
							<rect x={4} y={2} width={10} height={10} rx={1} fill={color} />
						) : mark === "dot" ? (
							<circle cx={8} cy={7} r={4.5} fill={color} />
						) : (
							<path
								d="M0 7H17"
								stroke={color}
								strokeWidth="2.5"
								strokeDasharray={mark === "dash" ? "4 3" : undefined}
							/>
						)}
					</svg>
					{label}
				</span>
			))}
		</div>
	);
}
