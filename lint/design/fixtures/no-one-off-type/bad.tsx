import { cn } from "@/lib/utils";

const enabled = true;

export const fixtures = (
	<div>
		<p className="text-[11px]">a</p> {/* expect: no-one-off-type */}
		<p className="uppercase">a</p> {/* expect: no-one-off-type */}
		<p className="tracking-widest">a</p> {/* expect: no-one-off-type */}
		<p className="tracking-[0.2em]">a</p> {/* expect: no-one-off-type */}
		<p className="font-black">a</p> {/* expect: no-one-off-type */}
		<p className={cn({ "uppercase text-xs": enabled })}>a</p>{" "}
		{/* expect: no-one-off-type */}
	</div>
);
