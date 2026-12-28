import {
	type ComponentProps,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { cn } from "@/lib/utils";

type More = "start" | "end" | "both";

/** Which edges hide something, or null when it all fits. */
export function hiddenEdges(box: {
	scrollLeft: number;
	scrollWidth: number;
	clientWidth: number;
}): More | null {
	// Browsers round widths, so one pixel isn't something to scroll to.
	const room = box.scrollWidth - box.clientWidth;
	if (room <= 1) return null;
	if (box.scrollLeft <= 1) return "end";
	return box.scrollLeft >= room - 1 ? "start" : "both";
}

/**
 * Wide maths or code that scrolls inside the page. Only while something is
 * hidden is it a tab stop with a spoken name, and index.css marks the edges
 * with more behind them. That mark needs 3px of bottom padding. Safari, unlike Chrome, never focuses a scrolling box
 * by itself, so without this its keyboard users can't reach the hidden part.
 */
export function SidewaysScroll({
	as = "div",
	label,
	className,
	...props
}: Omit<ComponentProps<"div">, "ref"> & {
	as?: "div" | "pre" | "span";
	/** What it holds, such as "Equation". */
	label: string;
}) {
	const ref = useRef<HTMLDivElement>(null);
	const [more, setMore] = useState<More | null>(null);
	const measure = useCallback(() => {
		if (ref.current) setMore(hiddenEdges(ref.current));
	}, []);

	// The content can change without changing the size of the box.
	useEffect(measure);
	useEffect(() => {
		if (!ref.current) return;
		const observer = new ResizeObserver(measure);
		observer.observe(ref.current);
		// So can a font that arrives late. WebKit can leave out this event, so
		// also wait for the fonts that the first measurement asked for.
		document.fonts.addEventListener("loadingdone", measure);
		void document.fonts.ready.then(measure);
		return () => {
			observer.disconnect();
			document.fonts.removeEventListener("loadingdone", measure);
		};
	}, [measure]);

	const Box = as as "div";
	return (
		<Box
			{...props}
			ref={ref}
			onScroll={measure}
			className={cn(
				"sideways-scroll focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
				className,
			)}
			{...(more && {
				"data-more": more,
				tabIndex: 0,
				// Not a region: a post can have a dozen, and each would be a landmark.
				role: "group",
				"aria-label": `${label}, scrolls sideways`,
			})}
		/>
	);
}
