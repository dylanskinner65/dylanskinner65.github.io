import { cn } from "@/lib/utils";

const enabled = true;

export const fixtures = (
	<div>
		<p className="text-red-500">a</p> {/* expect: no-palette-colour */}
		<p className="border-t-red-500">a</p> {/* expect: no-palette-colour */}
		<p className="ring-offset-red-500">a</p> {/* expect: no-palette-colour */}
		<p className="bg-white">a</p> {/* expect: no-palette-colour */}
		<p className="text-black/50">a</p> {/* expect: no-palette-colour */}
		<p className={cn({ "text-red-500": enabled })}>a</p>{" "}
		{/* expect: no-palette-colour */}
	</div>
);
