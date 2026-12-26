import { TOPIC_COLORS } from "@/features/latent/components/latent-space";
import { cn } from "@/lib/utils";

/** The colour key for a topic. The topic's name goes beside it. */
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
			style={{ background: TOPIC_COLORS[topic] }}
		/>
	);
}
