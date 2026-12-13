import { cn } from "@/lib/utils";

/** Decorative, since the adjacent text already identifies the post and topic. */
export function BlogIllustration({
	slug,
	topic,
	className,
}: {
	slug: string;
	topic?: number;
	className?: string;
}) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 88 72"
			className={cn("w-16 shrink-0 text-primary", className)}
			style={
				topic === undefined
					? undefined
					: { color: `var(--illustration-${topic + 1}, var(--primary))` }
			}
		>
			{/* Resolve crossing gaps against the row, including its highlighted state. */}
			<use
				className="[--background:var(--illustration-paper)]"
				href={`/media/blog/${slug}/illustration.svg#art`}
			/>
		</svg>
	);
}
