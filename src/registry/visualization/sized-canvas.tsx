import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import type { Size } from "@/registry/visualization/scale";

/**
 * Canvas for a drawing whose height comes from the page's CSS, such as a share
 * of the screen. Set the height in `className`.
 */
export function SizedCanvas({
	className = "",
	children,
}: {
	className?: string;
	children: (size: Size) => ReactNode;
}) {
	const ref = useRef<HTMLDivElement>(null);
	const [{ width, height }, setSize] = useState<Size>({ width: 0, height: 0 });
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		const measure = () =>
			setSize({ width: el.clientWidth, height: el.clientHeight });
		measure();
		const resize = new ResizeObserver(measure);
		resize.observe(el);
		return () => resize.disconnect();
	}, []);
	return (
		<div ref={ref} className={`relative w-full ${className}`}>
			{/* The column can measure near zero before its styles settle. */}
			{width >= 200 && children({ width, height })}
		</div>
	);
}
