import { cn } from "@/lib/utils";

export const fixtures = (
	<div>
		<a
			href="/a"
			className="focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
		>
			a
		</a>
		<a
			href="/a"
			className="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
		>
			a
		</a>
		<a
			href="/a"
			className={cn(
				"focus-visible:outline-none",
				"focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
			)}
		>
			a
		</a>
		<a href="/a" className="sr-only focus:not-sr-only">
			Skip to the list
		</a>
		<div className="has-focus-visible:outline-2 has-focus-visible:outline-ring">
			a
		</div>
		{/* Focused by script, so a ring would point at nothing useful. */}
		<div tabIndex={-1} className="outline-none">
			a
		</div>
		<div className="focus:not-focus-visible:outline-none">a</div>
		<p className="ring-1 ring-primary">not a focus style</p>
	</div>
);
