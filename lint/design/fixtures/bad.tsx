// Every line marked "expect: <rule>" must get that rule's diagnostic.
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const enabled = true;
const tone = { card: "border-destructive/20" };

export const fixtures = (
	<div>
		<p style={{ color: "#ff0000" }}>a</p> {/* expect: no-raw-colour */}
		<p style={{ color: "#f00" }}>a</p> {/* expect: no-raw-colour */}
		<p style={{ color: "#1234" }}>a</p> {/* expect: no-raw-colour */}
		<p style={{ background: "#12345678" }}>a</p> {/* expect: no-raw-colour */}
		<p style={{ color: "red" }}>a</p> {/* expect: no-raw-colour */}
		<p className="bg-[#fff]">a</p> {/* expect: no-raw-colour */}
		<p className="text-[rgb(0_0_0)]">a</p> {/* expect: no-raw-colour */}
		<svg fill="#abc" aria-hidden="true" /> {/* expect: no-raw-colour */}
		<p className="text-red-500">a</p> {/* expect: no-palette-colour */}
		<p className="border-t-red-500">a</p> {/* expect: no-palette-colour */}
		<p className="ring-offset-red-500">a</p> {/* expect: no-palette-colour */}
		<p className="bg-white">a</p> {/* expect: no-palette-colour */}
		<p className="text-black/50">a</p> {/* expect: no-palette-colour */}
		<p className={cn({ "text-red-500": enabled })}>a</p>{" "}
		{/* expect: no-palette-colour */}
		<p className="text-[11px]">a</p> {/* expect: no-one-off-type */}
		<p className="uppercase">a</p> {/* expect: no-one-off-type */}
		<p className="tracking-widest">a</p> {/* expect: no-one-off-type */}
		<p className="tracking-[0.2em]">a</p> {/* expect: no-one-off-type */}
		<p className="font-black">a</p> {/* expect: no-one-off-type */}
		<p className={cn({ "uppercase text-xs": enabled })}>a</p>{" "}
		{/* expect: no-one-off-type */}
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
		<Card className="my-4 bg-muted">a</Card>{" "}
		{/* expect: no-restyled-components */}
		<Card className={cn("my-4", "rounded-none")}>a</Card>{" "}
		{/* expect: no-restyled-components */}
		<Card className={tone.card}>a</Card> {/* expect: no-restyled-components */}
		<Badge className="font-mono">a</Badge>{" "}
		{/* expect: no-restyled-components */}
	</div>
);
