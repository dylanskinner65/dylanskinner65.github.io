import type { ReactNode } from "react";
import type { LatentRef } from "@/features/latent/components/latent-focus-map";
import { cn } from "@/lib/utils";

export type OnLight = (v: { refs: LatentRef[]; label: string }) => void;

/**
 * Hovering or focusing anything inside lights `refs` on the side map. The
 * light stays on after the pointer leaves, so the list under the map can be
 * clicked.
 */
export function Lights({
	refs,
	label,
	onLight,
	active = false,
	className,
	children,
}: {
	refs: LatentRef[];
	label: string;
	onLight: OnLight;
	active?: boolean;
	className?: string;
	children: ReactNode;
}) {
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: hover only previews; the links inside are the real controls
		<div
			className={cn(
				"group/light -mx-4 rounded-lg px-4 transition-colors hover:bg-accent/60",
				active && "bg-accent/60",
				className,
			)}
			onMouseEnter={() => onLight({ refs, label })}
			onFocus={() => onLight({ refs, label })}
		>
			{children}
		</div>
	);
}
