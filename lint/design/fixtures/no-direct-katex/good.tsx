import remarkMath from "remark-math";
import { rehypeMath } from "@/registry/rehype-math";
import { Tex } from "@/registry/tex";
import { MathText } from "@/registry/visualization/math-text";

export const plugins = [remarkMath, rehypeMath];
export const word = "katex";

export const fixtures = (
	<p className="[&_.katex]:text-sm">
		<Tex>{"w^2"}</Tex>
		<MathText>{"Step $12$ of $180$"}</MathText>
	</p>
);
