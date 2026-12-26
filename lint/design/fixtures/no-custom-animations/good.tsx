import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const busy = true;
export const setting = { animation: false };

export const fixtures = (
	<div>
		<p className="transition-colors duration-200 hover:bg-muted">a</p>
		<p className={busy ? "motion-safe:animate-spin" : ""}>a</p>
		<p className="animate-pulse motion-reduce:animate-none">a</p>
		<p className={cn("animate-pulse", "motion-reduce:animate-none")}>a</p>
		<p className={cn("motion-safe:transition-transform", busy && "rotate-180")}>
			turned by a press, not by hover
		</p>
		<Skeleton className="h-10" />
		<p className="-translate-y-1/2">placed, not moving</p>
		<p style={{ transform: "translate(-50%, 0)" }}>a</p>
	</div>
);
