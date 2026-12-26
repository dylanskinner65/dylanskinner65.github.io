import { Options } from "@/registry/visualization/controls";

const set = () => {};

export const fixtures = (
	<div>
		<Options
			label="Kernel"
			names={["Uniform", "Gaussian"]}
			active={0}
			select={set}
		/>
		{/* A target over a mark, which no shared control draws. */}
		<button
			type="button"
			aria-pressed="true"
			aria-label="Patient 3"
			className="absolute h-11 w-11 hover:bg-muted"
		/>
		<label>
			<input type="checkbox" className="size-4 accent-primary" /> Histogram
		</label>
	</div>
);
