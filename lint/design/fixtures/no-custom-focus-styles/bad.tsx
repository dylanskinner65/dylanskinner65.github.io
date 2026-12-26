import { cn } from "@/lib/utils";

export const control = "rounded-md focus-visible:ring-destructive/20"; // expect: no-custom-focus-styles

export const fixtures = (
	<div>
		<a
			href="/a"
			className="focus-visible:outline-2 focus-visible:outline-primary"
		>
			a
		</a>
		{/* expect: no-custom-focus-styles */}
		<a href="/a" className="focus-visible:ring-4 focus-visible:ring-ring">
			a
		</a>
		{/* expect: no-custom-focus-styles */}
		<a href="/a" className="focus-visible:outline-[5px]">
			a
		</a>
		{/* expect: no-custom-focus-styles */}
		<a href="/a" className="focus:ring-2 focus:ring-ring">
			a
		</a>
		{/* expect: no-custom-focus-styles */}
		<a href="/a" className="rounded-md outline-none">
			a
		</a>
		{/* expect: no-custom-focus-styles (warning) */}
		<a href="/a" className={cn("focus-visible:outline-none", "p-2")}>
			a
		</a>
		{/* expect: no-custom-focus-styles (warning) */}
	</div>
);
