import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { SidewaysScroll } from "@/registry/sideways-scroll";
import { Tex } from "@/registry/tex";

/** The arithmetic behind a figure, folded away. Pass it as `details`. */
export function Workings({
	open,
	children,
}: {
	/** Start unfolded, when the arithmetic is what the figure is about. */
	open?: boolean;
	children: ReactNode;
}) {
	return (
		<details open={open} className="group mt-1">
			<summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 rounded-md font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
				Work through the numbers
				<ChevronDown
					aria-hidden="true"
					className="size-4 group-open:rotate-180"
				/>
			</summary>
			<div className="space-y-3 pb-2 text-pretty">{children}</div>
		</details>
	);
}

/** A centered equation in the workings. It scrolls if a phone can't fit it. */
export function Equation({ children }: { children: string }) {
	return (
		<SidewaysScroll
			label="Equation"
			className="py-1.5 text-center whitespace-nowrap text-foreground"
		>
			<Tex>{`\\displaystyle ${children}`}</Tex>
		</SidewaysScroll>
	);
}
