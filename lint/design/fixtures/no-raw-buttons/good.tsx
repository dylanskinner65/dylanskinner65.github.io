import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export const fixtures = (
	<div>
		<Button type="submit">Run</Button>
		<Button asChild variant="outline">
			<Link to="/blog">Read</Link>
		</Button>
		{/* A row in a list. */}
		<button
			type="button"
			className="flex min-h-12 w-full items-center gap-2 border-b px-2 text-left hover:bg-muted"
		>
			Goal, 12:04
		</button>
		{/* A tab, filled only while pressed. */}
		<button
			type="button"
			aria-pressed="true"
			className="min-h-11 rounded-lg px-2 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
		>
			12
		</button>
		{/* A light tint marks a row; it is not a filled button. */}
		<button type="button" className="min-h-11 rounded-md bg-primary/5 px-2">
			UTA at SEA
		</button>
		{/* A target over a mark. */}
		<button
			type="button"
			aria-label="Explore tree 1"
			className="rounded-lg hover:bg-primary/5"
		/>
		<span className="size-2 rounded-full bg-primary" />
		<Link to="/" className="text-primary hover:underline">
			Home
		</Link>
	</div>
);
