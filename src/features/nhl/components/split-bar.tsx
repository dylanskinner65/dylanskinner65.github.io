import { cn } from "@/lib/utils";

/** Two teams' shares of a whole. The numbers beside it carry the values. */
export function SplitBar({
	away,
	home,
	className,
}: {
	away: number;
	home: number;
	className?: string;
}) {
	return (
		<span aria-hidden="true" className={cn("flex gap-0.5", className)}>
			{away > 0 && <span className="bg-(--away)" style={{ flex: away }} />}
			{home > 0 && <span className="bg-(--home)" style={{ flex: home }} />}
		</span>
	);
}
