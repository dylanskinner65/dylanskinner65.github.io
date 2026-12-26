export const fixtures = (
	<div>
		<select aria-label="Kernel">
			<option>Uniform</option>
		</select>
		{/* expect: no-raw-figure-choices */}
		<input type="radio" name="kernel" aria-label="Uniform" />
		{/* expect: no-raw-figure-choices */}
		<div role="radiogroup" aria-label="Kernel" />
		{/* expect: no-raw-figure-choices */}
	</div>
);
