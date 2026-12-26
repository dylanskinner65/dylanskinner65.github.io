import { cn } from "@/lib/utils";

const enabled = true;

export const fixtures = (
	<div>
		<p className="shadow">a</p> {/* expect: no-effects */}
		<p className="shadow-xs">a</p> {/* expect: no-effects */}
		<p className="shadow-lg">a</p> {/* expect: no-effects */}
		<p className="shadow-[0_2px_4px_var(--foreground)]">a</p>{" "}
		{/* expect: no-effects */}
		<p className="drop-shadow-md">a</p> {/* expect: no-effects */}
		<p className="backdrop-blur-sm">a</p> {/* expect: no-effects */}
		<p className="animate-ping">a</p> {/* expect: no-effects */}
		<p style={{ boxShadow: "0 2px 4px var(--foreground)" }}>a</p>{" "}
		{/* expect: no-effects */}
		<p className={cn({ shadow: enabled })}>a</p> {/* expect: no-effects */}
	</div>
);
