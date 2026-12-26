import { Fragment } from "react";
import { Tex } from "@/registry/tex";

/** Closing marks that must not start a new line after the maths. */
const closing = /^[.,;:!?)’”%]+/;

/**
 * The `aria-label` for a control whose name holds maths, as browsers leave
 * MathML out of a name. It suits numbers. Spell anything else out.
 */
export const spoken = (name: string) =>
	name.includes("$") ? name.replaceAll("$", "") : undefined;

/**
 * A sentence with maths between dollar signs, as in a post: "Step $12$ of
 * $180$." Captions and labels can then stay plain strings.
 */
export function MathText({ children }: { children: string }) {
	const parts = children.split("$");
	return parts.map((part, i) => {
		if (i % 2 === 0) {
			const text = i > 0 ? part.replace(closing, "") : part;
			// biome-ignore lint/suspicious/noArrayIndexKey: the parts never reorder
			return <Fragment key={i}>{text}</Fragment>;
		}
		const tail = parts[i + 1]?.match(closing)?.[0];
		return (
			// biome-ignore lint/suspicious/noArrayIndexKey: the parts never reorder
			<span key={i} className={tail && "whitespace-nowrap"}>
				<Tex>{part}</Tex>
				{tail}
			</span>
		);
	});
}

/** For the `renderLabel` of a Legend whose names hold maths. */
export const math = (label: string) => (
	<span>
		<MathText>{label}</MathText>
	</span>
);
