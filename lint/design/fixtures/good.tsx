// Nothing in this file may get a design-system diagnostic.
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const open = true;
export const instruction = "Convert the word to uppercase";
export const shadowWord = "A shadow price is a Lagrange multiplier";
export const anchor = "#add";

export const fixtures = (
	<div>
		<a href="#bad">Details</a>
		<a href="#fed">Fed</a>
		<p className="text-primary">token colour</p>
		<p className="bg-muted text-muted-foreground">token colours</p>
		<p style={{ color: "var(--chart-1)" }}>token via var</p>
		<p style={{ color: "currentColor" }}>current colour</p>
		<svg fill="currentColor" aria-hidden="true" />
		<p className="text-xs tracking-tight">type scale</p>
		<p className="shadow-none">reset</p>
		<p className="ring-2 ring-ring/50">focus ring</p>
		<p>The word uppercase in plain text</p>
		<p className={cn("text-sm", { "text-primary": open })}>tokens in cn</p>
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
