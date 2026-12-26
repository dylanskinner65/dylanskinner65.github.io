import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";

export const fixtures = (
	<div>
		<button type="button" className="min-h-11 px-2">
			All
		</button>
		<button type="button" className="h-5 min-h-11">
			the larger minimum wins
		</button>
		<Button size="sm">32px, a system size</Button>
		<Button className="[&_svg]:size-3">
			<Check className="size-3" /> a small icon in a full-size button
		</Button>
		<button
			type="button"
			aria-label="Close"
			className="relative size-5 after:absolute after:-inset-3"
		/>
		<label className="flex min-h-11 items-center">
			<input type="checkbox" className="size-4" /> Histogram
		</label>
		<button type="button" className="relative min-h-11 after:h-0.5">
			a thin line under a tall button
		</button>
		<span className="size-2 rounded-full" />
		<Button className="h-[2rem]">All</Button>
		<Button className="h-[2.75rem]">All</Button>
		<button type="button" className="h-6 min-h-[2rem]">
			All
		</button>
	</div>
);
