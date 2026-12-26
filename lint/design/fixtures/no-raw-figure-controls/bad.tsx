const set = () => {};

export const fixtures = (
	<div>
		<input type="range" aria-label="Weight" className="h-11 w-full" />
		{/* expect: no-raw-figure-controls */}
		<input type={"range"} aria-label="Weight" />
		{/* expect: no-raw-figure-controls */}
		{/* Shown again on focus, so it is not keyboard-only. */}
		<input
			type="range"
			aria-label="Weight"
			className="sr-only focus:not-sr-only"
		/>
		{/* expect: no-raw-figure-controls */}
		{/* Hidden at one width only. */}
		<input type="range" aria-label="Weight" className="@lg:sr-only" />
		{/* expect: no-raw-figure-controls */}
		{/* Hidden, but the keyboard can't reach it either. */}
		<input type="range" aria-label="Weight" className="sr-only" tabIndex={-1} />
		{/* expect: no-raw-figure-controls */}
		{/* Nothing to say what it changes. */}
		<input type="range" className="sr-only" onChange={set} />
		{/* expect: no-raw-figure-controls */}
		<div
			role="slider"
			tabIndex={0}
			aria-label="Weight"
			aria-valuenow={1}
			aria-valuemin={0}
			aria-valuemax={2}
		/>
		{/* expect: no-raw-figure-controls */}
	</div>
);
