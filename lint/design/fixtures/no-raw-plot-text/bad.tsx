export const fixtures = (
	<svg aria-hidden="true">
		<text x={42} y={80}>
			25
		</text>
		{/* expect: no-raw-plot-text */}
		<text x={42} y={80} />
		{/* expect: no-raw-plot-text */}
		<text x={42} y={80} fontSize={10}>
			25
		</text>
		{/* expect: no-raw-plot-text */}
	</svg>
);
