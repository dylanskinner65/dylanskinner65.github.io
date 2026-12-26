import { cn } from "@/lib/utils";

const wide = true;
export const gap = "gap-[7px]"; // expect: no-arbitrary-spacing

export const fixtures = (
	<div>
		<p className="pl-[1.125rem]">a</p>
		{/* expect: no-arbitrary-spacing */}
		<p className="flex sm:gap-x-[13px]">a</p>
		{/* expect: no-arbitrary-spacing */}
		<p className="-mt-[3px]">a</p>
		{/* expect: no-arbitrary-spacing */}
		<p className="scroll-mt-[0.4em]">a</p>
		{/* expect: no-arbitrary-spacing */}
		<p className={cn("p-2", wide && "[&>svg]:mr-[-5px]")}>a</p>
		{/* expect: no-arbitrary-spacing */}
	</div>
);
