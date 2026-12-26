import { Settings } from "lucide-react";
import { Label } from "@/registry/visualization/drawing";
import { MathLabel } from "@/registry/visualization/plot-label";
import { clamp } from "@/registry/visualization/scale";

const width = 400;
const r = 9;
const sizes = [12, 14];

export const fixtures = (
	<g>
		<Label x={1} y={1} size={12}>
			a
		</Label>
		<Label x={8} y={9}>
			the default is 13
		</Label>
		{/* Numbers in a test, a call or a sum are not sizes. */}
		<MathLabel x={1} y={1} size={width > 10 ? 14 : 12}>
			a
		</MathLabel>
		<MathLabel x={1} y={1} size={clamp(r * 1.28, 12, 16)}>
			a
		</MathLabel>
		<MathLabel x={1} y={1} size={sizes[0]}>
			a
		</MathLabel>
		{/* An icon is not text. */}
		<Settings size={10} aria-hidden="true" />
		<g fontSize={120} />
		<p style={{ fontSize: "0.75rem", lineHeight: 1 }}>a</p>
		<p style={{ fontSize: "0.85rem" }}>a</p>
		<p style={{ fontSize: "0.9em" }}>relative to its parent</p>
		<g fontSize="0.75rem" />
		<g fontSize=".8rem" />
		<g fontSize="1rem" />
		<g fontSize="12px" />
		<g fontSize="0.6em" />
	</g>
);
