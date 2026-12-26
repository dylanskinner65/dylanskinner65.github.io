// WebKit scales a foreignObject separately from its SVG.
import { MathLabel } from "@/registry/visualization/plot-label";

export const note = "foreignObject";
export const mark = document.createElementNS("http://www.w3.org/2000/svg", "g");

export const fixtures = (
	<g>
		<MathLabel x={10} y={10}>
			{"w^2"}
		</MathLabel>
		<desc>Not a foreignObject</desc>
	</g>
);
