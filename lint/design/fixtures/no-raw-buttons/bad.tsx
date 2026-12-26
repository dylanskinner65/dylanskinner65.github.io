import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

const wide = true;

export const fixtures = (
	<div>
		<button
			type="button"
			className="rounded-md bg-primary px-4 py-2 text-primary-foreground"
		>
			Run
		</button>
		{/* expect: no-raw-buttons */}
		<button
			type="button"
			className={cn("h-11 bg-secondary/80", wide && "w-full")}
		>
			Run
		</button>
		{/* expect: no-raw-buttons */}
		<Link to="/blog" className="rounded-md bg-primary px-4 py-2">
			Read
		</Link>
		{/* expect: no-raw-buttons */}
		<button type="button" className="rounded-md border px-3 hover:bg-muted">
			Next
		</button>
		{/* expect: no-raw-buttons (warning) */}
		<input type="submit" value="Send" />
		{/* expect: no-raw-buttons */}
	</div>
);
