import { Slider } from "@/registry/visualization/controls";

const set = () => {};
export const selector = '[role="slider"]';

export const fixtures = (
	<div>
		<Slider label="Weight" value={1} max={3} step={0.1} onChange={set} />
		{/* Keyboard access to something the pointer drags. */}
		<input
			type="range"
			aria-label="Rotate surface"
			className="sr-only"
			min={0}
			max={360}
			onChange={set}
		/>
		<input
			type="range"
			aria-labelledby="surface"
			className="peer sr-only"
			tabIndex={0}
		/>
		<label>
			<input type="checkbox" className="size-4 accent-primary" /> Histogram
		</label>
	</div>
);
