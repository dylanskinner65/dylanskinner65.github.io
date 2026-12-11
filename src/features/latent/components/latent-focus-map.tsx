import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { LatentLayout } from "@/features/latent/api/data";
import { LatentSpace } from "@/features/latent/components/latent-space";
import { cn } from "@/lib/utils";

/** A doc id ("blog/ppo") or a whole topic ("topic:5"). */
export type LatentRef = string;

/** Indices of the docs a list of refs points at, in layout order. */
export function resolveRefs(layout: LatentLayout, refs: LatentRef[]): number[] {
	const out = new Set<number>();
	for (const ref of refs) {
		if (ref.startsWith("topic:")) {
			const t = Number(ref.slice(6));
			layout.docs.forEach((d, i) => {
				if (d.topic === t) out.add(i);
			});
		} else {
			const i = layout.docs.findIndex((d) => d.id === ref);
			if (i >= 0) out.add(i);
		}
	}
	return [...out];
}

/**
 * A small, non-zooming map that lights the sections of a set of docs and
 * flies the camera to them. Null lights everything.
 */
export function LatentFocusMap({
	layout,
	docs,
	className,
}: {
	layout: LatentLayout;
	docs: number[] | null;
	className?: string;
}) {
	const navigate = useNavigate();
	const highlight = useMemo(() => {
		if (!docs) return null;
		const set = new Set(docs);
		return Float32Array.from(layout.chunks, (c) => (set.has(c.doc) ? 1 : 0));
	}, [layout, docs]);
	return (
		<div className={cn("w-full", className)}>
			<LatentSpace
				layout={layout}
				highlight={highlight}
				onSelect={(chunk) =>
					navigate(layout.docs[layout.chunks[chunk].doc].href)
				}
				className="size-full"
			/>
		</div>
	);
}
