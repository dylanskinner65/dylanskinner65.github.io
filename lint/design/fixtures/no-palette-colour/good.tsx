import { cn } from "@/lib/utils";

const open = true;

export const fixtures = (
	<div>
		<p className="text-primary">token colour</p>
		<p className="bg-muted text-muted-foreground">token colours</p>
		<p className={cn("text-sm", { "text-primary": open })}>tokens in cn</p>
	</div>
);
