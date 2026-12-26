import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const tone = { card: "border-destructive/20" };

export const fixtures = (
	<div>
		<Card className="my-4 bg-muted">a</Card>{" "}
		{/* expect: no-restyled-components */}
		<Card className={cn("my-4", "rounded-none")}>a</Card>{" "}
		{/* expect: no-restyled-components */}
		<Card className={tone.card}>a</Card> {/* expect: no-restyled-components */}
		<Badge className="font-mono">a</Badge>{" "}
		{/* expect: no-restyled-components */}
	</div>
);
