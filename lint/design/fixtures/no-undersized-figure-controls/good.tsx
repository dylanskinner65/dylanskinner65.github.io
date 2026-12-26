import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";

const link: ComponentProps<typeof Button> = { className: "h-11" };
const n = 1;

export const fixtures = (
	<div>
		<Button className="h-11 text-xs">Play</Button>
		<Button size="icon" className="size-11" aria-label="Next" />
		<Button {...link}>Play</Button>
		<div className="flex gap-1.5 [&>button]:h-11 [&>button]:px-1.5">
			<Button>Add point</Button>
			{n > 1 && <Button variant="outline">Remove point</Button>}
		</div>
		<button type="button" className="h-9 min-h-11">
			the larger minimum wins
		</button>
		{/* Stretched by its grid; the browser tests measure it. */}
		<button type="button" aria-label="Explore tree 1" className="rounded-lg" />
		<button type="button" className="group h-11">
			<span className="flex h-9">a smaller face on a 44px target</span>
		</button>
		<Button className="h-[2.75rem]">Play</Button>
		<Button className="min-h-[2.8rem]">Play</Button>
		<Button className="h-[3rem]">Play</Button>
		<Button className="h-[44px]">Play</Button>
		<Button className="h-9 min-h-[2.75rem]">Play</Button>
		<Button className="h-[2rem] min-h-11">Play</Button>
		<button type="button" className="min-h-9 h-[2.75rem]">
			Play
		</button>
		<button type="button" className="min-h-11 [&_svg]:size-[1rem]">
			Play
		</button>
	</div>
);
