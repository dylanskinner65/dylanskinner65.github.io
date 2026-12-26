import { MarkdownText } from "@/registry/markdown-text";
import { Label } from "@/registry/visualization/drawing";
import { MathLabel } from "@/registry/visualization/plot-label";

const text = "Loss";

export const fixtures = (
	<g>
		<Label x={42} y={80}>
			{text}
			<tspan dy={14}>per tree</tspan>
		</Label>
		<MathLabel x={42} y={80}>
			25
		</MathLabel>
		<MarkdownText content={text} />
	</g>
);
