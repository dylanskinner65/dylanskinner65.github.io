import { Fragment } from "react";
import { Tex } from "@/registry/tex";

/** Closing marks that must not start a new line after the maths. */
const closing = /^[.,;:!?)’”%]+/;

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
