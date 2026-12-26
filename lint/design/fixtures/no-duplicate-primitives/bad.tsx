import { Command } from "cmdk"; // expect: no-duplicate-primitives
import { Tooltip as Primitive } from "radix-ui"; // expect: no-duplicate-primitives
import type { ReactNode } from "react";
import { LineChart } from "recharts"; // expect: no-duplicate-primitives

function Slider() {
	return <Primitive.Root />;
} // expect: no-duplicate-primitives (warning)

export default function Stepper() {
	return null;
} // expect: no-duplicate-primitives (warning)

const Badge = ({ children }: { children: ReactNode }) => <b>{children}</b>; // expect: no-duplicate-primitives (warning)

export const fixtures = (
	<div>
		<Slider />
		<Badge>
			<Command />
			<LineChart />
		</Badge>
		<textarea aria-label="Note" />
		{/* expect: no-duplicate-primitives */}
		<kbd>Esc</kbd>
		{/* expect: no-duplicate-primitives */}
		<dialog open>a</dialog>
		{/* expect: no-duplicate-primitives */}
		<div role="tablist" />
		{/* expect: no-duplicate-primitives */}
		<input type="search" aria-label="Find" />
		{/* expect: no-duplicate-primitives */}
		<input aria-label="Name" />
		{/* expect: no-duplicate-primitives */}
	</div>
);
