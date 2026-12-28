import { cn } from "@/lib/utils";

/**
 * The colour key for a topic. The topic's name goes beside it. The colour comes
 * from the token, since TOPIC_COLORS would load the 3D map with every dot.
 */
export function TopicDot({
	topic,
	className,
}: {
	topic: number;
	className?: string;
}) {
	return (
		<span
			aria-hidden="true"
			className={cn("size-2 shrink-0 rounded-full", className)}
			style={{ background: `var(--chart-${topic + 1})` }}
		/>
	);
}
