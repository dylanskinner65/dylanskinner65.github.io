import { ArrowDown } from "lucide-react";
import type { ReactNode } from "react";
export function FigureLinks({
	labels,
	sketches,
}: {
	labels: string[][];
	sketches: ReactNode[];
}) {
	return (
		<nav
			aria-label="Interactive figures"
			className="@container grid grid-cols-5 border-y py-2"
		>
			{labels.map(([full, short], i) => (
				<a
					key={full}
					href={`#figure-${i + 1}`}
					className="flex flex-col items-center gap-2 rounded-md py-2.5 text-xs font-medium text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring @2xl:text-sm"
				>
					<svg
						aria-hidden="true"
						viewBox="0 0 88 53"
						className="h-10 w-11/12 max-w-22 text-foreground @lg:h-14"
						stroke="currentColor"
						strokeWidth={1.7}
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
