import { TopicDot } from "@/features/latent/components/topic-dot";
import type { ContentMetadata } from "@/lib/content";
import { cn } from "@/lib/utils";

/** A post's topic by name, with its dot. It goes above the post's title. */
export function TopicLabel({
	topic,
	className,
}: {
	topic: NonNullable<ContentMetadata["topic"]>;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"flex items-center gap-1.5 text-xs text-muted-foreground",
				className,
			)}
		>
			<TopicDot topic={topic.index} />
			<span className="min-w-0 wrap-break-word">
				{topic.label.charAt(0).toUpperCase() + topic.label.slice(1)}
			</span>
		</div>
	);
}
