import { Label } from "@/registry/visualization/drawing";
import { MathLabel, PlotLabel } from "@/registry/visualization/plot-label";

const small = true;
const frame = { width: 300, height: 200 };

export const fixtures = (
	<g>
		<Label x={1} y={1} size={11}>
			a
		</Label>
		{/* expect: no-small-plot-labels */}
		<Label x={1} y={1} size={11.5}>
			a
		</Label>
		{/* expect: no-small-plot-labels */}
		<MathLabel x={1} y={1} size={small ? 10 : 12}>
			a
		</MathLabel>
		{/* expect: no-small-plot-labels */}
		<PlotLabel frame={frame} x={1} y={1} size={9}>
			a
		</PlotLabel>
		{/* expect: no-small-plot-labels */}
		<g fontSize="10" />
		{/* expect: no-small-plot-labels */}
		<g fontSize={small ? 14 : 8} />
		{/* expect: no-small-plot-labels */}
		<p style={{ fontSize: 10 }}>a</p>
		{/* expect: no-small-plot-labels */}
		<p style={{ fontSize: "11px" }}>a</p>
		{/* expect: no-small-plot-labels */}
		<p style={{ fontSize: "0.7rem" }}>a</p>
		{/* expect: no-small-plot-labels */}
		<g fontSize="0.6rem" />
		{/* expect: no-small-plot-labels */}
		<g fontSize={small ? ".7rem" : "1rem"} />
		{/* expect: no-small-plot-labels */}
		<g fontSize="0.749rem" />
		{/* expect: no-small-plot-labels */}
		<g fontSize="11px" />
		{/* expect: no-small-plot-labels */}
		<p style={{ fontSize: "0.7499rem" }}>a</p>
		{/* expect: no-small-plot-labels */}
	</g>
);
