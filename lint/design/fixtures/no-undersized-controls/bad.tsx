import { Button } from "@/components/ui/button";

export const fixtures = (
	<div>
		<button type="button" aria-label="Close" className="size-5" />
		{/* expect: no-undersized-controls (warning) */}
		<button type="button" className="h-[28px] px-2">
			All
		</button>
		{/* expect: no-undersized-controls (warning) */}
		<Button className="h-7">All</Button>
		{/* expect: no-undersized-controls (warning) */}
		<select aria-label="Team" className="min-h-6">
			<option>UTA</option>
		</select>
		{/* expect: no-undersized-controls (warning) */}
		<Button className="h-[1.99rem]">All</Button>
		{/* expect: no-undersized-controls (warning) */}
		<button type="button" className="size-[1.5rem]" aria-label="Close" />
		{/* expect: no-undersized-controls (warning) */}
		<button type="button" className="min-h-[.5rem]">
			All
		</button>
		{/* expect: no-undersized-controls (warning) */}
	</div>
);
