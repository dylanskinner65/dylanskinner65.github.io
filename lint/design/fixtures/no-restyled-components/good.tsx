import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const open = true;

export const fixtures = (
	<div>
		<Card className="my-4 w-full gap-2">layout only</Card>
		<Card className={cn("not-prose my-12", open && "w-full")}>
			layout in cn
		</Card>
		<CardTitle className="text-lg">size only</CardTitle>
		<Button className="self-center" variant="ghost">
			layout only
		</Button>
	</div>
);
