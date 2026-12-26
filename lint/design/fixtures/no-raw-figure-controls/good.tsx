import { Slider } from "@/registry/visualization/controls";

const set = () => {};
const busy = false;
const name = "surface";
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
		<input
			type="range"
			className="sr-only"
			aria-label="Weight"
			aria-hidden={false}
		/>
		<input
			type="range"
			className="sr-only"
			aria-label="Weight"
			aria-hidden="false"
		/>
		<input
			type="range"
			className="sr-only"
			aria-label="Weight"
			disabled={false}
		/>
		<input
			type="range"
			className="sr-only"
			aria-label="Weight"
			hidden={false}
		/>
		{/* Off for now, and on again later. */}
		<input
			type="range"
			className="sr-only"
			aria-label="Weight"
			disabled={busy}
		/>
		<input
			type="range"
			className="sr-only"
			aria-label=""
			aria-labelledby="surface"
		/>
		<input type="range" className="sr-only" aria-label={`Rotate ${name}`} />
	</div>
);
