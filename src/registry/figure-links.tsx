import { ArrowDown } from "lucide-react";
import type { ReactNode } from "react";
/** The full name, then a short one if a phone needs it. */
export type Label = [full: string, short?: string];

/**
 * A thumbnail link to each figure. Draw four or five sketches on an 88 by 53 grid, or
 * three on 132 by 60.
 */
export function FigureLinks({
	labels,
	targets,
	sketches,
}: {
	labels: Label[];
	/** When a sketch introduces a group of figures, link its first one. */
	targets?: number[];
	sketches: ReactNode[];
}) {
	const three = labels.length === 3;
	return (
		<nav
			aria-label="Interactive figures"
			className={`@container grid border-y py-2 ${three ? "grid-cols-3" : labels.length === 4 ? "grid-cols-4" : "grid-cols-5"}`}
		>
			{labels.map(([full, short = full], i) => (
				<a
					key={full}
					href={`#figure-${targets?.[i] ?? i + 1}`}
					className="flex flex-col items-center gap-2 rounded-md py-2.5 text-xs font-medium text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring @2xl:text-sm"
				>
					<svg
						aria-hidden="true"
						viewBox={three ? "0 0 132 60" : "0 0 88 53"}
						className={`w-11/12 text-foreground ${three ? "h-12 max-w-37 @lg:h-16" : "h-10 max-w-22 @lg:h-14"}`}
						stroke="currentColor"
						strokeWidth={three ? 2.4 : 1.7}
						strokeLinecap="round"
						strokeLinejoin="round"
						fill="none"
					>
						{sketches[i]}
					</svg>
					<span className="@xl:hidden">{short}</span>
					<span className="hidden @xl:inline-flex items-center gap-1">
						{full}
						<ArrowDown aria-hidden="true" className="size-3.5" />
					</span>
				</a>
			))}
		</nav>
	);
}
