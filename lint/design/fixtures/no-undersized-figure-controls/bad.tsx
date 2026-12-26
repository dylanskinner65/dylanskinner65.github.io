import { Button } from "@/components/ui/button";

export const fixtures = (
	<div>
		<button type="button" className="h-9 px-2">
			Uniform
		</button>
		{/* expect: no-undersized-figure-controls */}
		<button type="button" className="min-h-11 @lg:min-h-9">
			Uniform
		</button>
		{/* expect: no-undersized-figure-controls */}
		<button type="button" className="min-h-[40px]">
			Uniform
		</button>
		{/* expect: no-undersized-figure-controls */}
		<Button>Play</Button>
		{/* expect: no-undersized-figure-controls */}
		<Button size="icon-lg" className="ml-auto">
			Play
		</Button>
		{/* expect: no-undersized-figure-controls */}
		<div className="flex gap-2">
			<Button>Play</Button>
		</div>
		{/* expect: no-undersized-figure-controls */}
		<Button className="h-[2rem]">Play</Button>
		{/* expect: no-undersized-figure-controls */}
		<Button className="min-h-[2.5rem]">Play</Button>
		{/* expect: no-undersized-figure-controls */}
		<Button className="h-[2.749rem]">Play</Button>
		{/* expect: no-undersized-figure-controls */}
		<Button className="h-[.5rem]">Play</Button>
		{/* expect: no-undersized-figure-controls */}
		<Button className="h-11 @lg:h-[2rem]">Play</Button>
		{/* expect: no-undersized-figure-controls */}
		<button type="button" className="size-[2.7rem]" aria-label="Next" />
		{/* expect: no-undersized-figure-controls */}
		<button type="button" className="h-[43.9px]">
			Play
		</button>
		{/* expect: no-undersized-figure-controls */}
	</div>
);
