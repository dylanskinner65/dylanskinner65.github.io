import {
	type KeyboardEvent,
	type PointerEvent,
	type ReactNode,
	useEffect,
	useRef,
} from "react";
import { clamp, type Size, type XY } from "@/registry/visualization/scale";

type Press = XY & {
	id: number;
	stage: "waiting" | "dragging" | "pinched";
};

/**
 * A chart that is itself a slider over its observations, with a selection that
 * stays after the pointer and the focus leave. Put the drawing inside: it is
 * hidden from screen readers, so `valueText` has to say everything it shows.
 * For a selection that ends with the hover or the focus, use Inspector.
 *
 * Arrow keys, Home and End step through every observation, even those that
 * share a position. A mouse previews on hover. A finger has to move sideways
 * or lift before it picks, so scrolling past never changes the selection, and
 * a second finger is a pinch, which never picks.
 */
export function Scrubber({
	name,
	count,
	index,
	from = index,
	valueText,
	describedBy,
	size,
	nearest,
	preview,
	select,
	onEscape,
	hoverOnly,
	onFocusChange,
	className = "",
	children,
}: {
	name: string;
	count: number;
	/** The observation on show, which can be a preview. */
	index: number;
	/** Where the keys step from. Pass the selection to ignore a preview. */
	from?: number;
	valueText: string;
	describedBy?: string;
	/** The size of the drawing. It fills this element. */
	size: Size;
	/** The observation for a position in the drawing. */
	nearest: (point: XY) => number;
	/** What the pointer is over, or null once it leaves or gives up. */
	preview: (index: number | null) => void;
	select: (index: number) => void;
	/** Runs on Escape. Without it, Escape drops a press and bubbles. */
	onEscape?: () => void;
	/** A mouse only previews. Touch and the keys still select. */
	hoverOnly?: boolean;
	onFocusChange?: (focused: boolean) => void;
	className?: string;
	children: ReactNode;
}) {
	const press = useRef<Press | null>(null);
	// Selecting can be a navigation, which React may render after the next key.
	// Until `from` catches up, keys step from the last one they asked for.
	const asked = useRef<{ start: number; targets: number[] } | null>(null);
	useEffect(() => {
		if (from === asked.current?.targets.at(-1)) asked.current = null;
	}, [from]);
	const position = () => {
		const { start, targets } = asked.current ?? { start: from, targets: [] };
		if (from !== start && !targets.includes(from)) {
			asked.current = null;
			return from;
		}
		return targets.at(-1) ?? from;
	};
	const at = (e: PointerEvent<HTMLElement>) => {
		const box = e.currentTarget.getBoundingClientRect();
		return nearest({
			x: ((e.clientX - box.left) * size.width) / box.width,
			y: ((e.clientY - box.top) * size.height) / box.height,
		});
	};
	function onKeyDown(e: KeyboardEvent) {
		if (e.key === "Escape") {
			press.current = null;
			asked.current = null;
			if (onEscape) {
				e.preventDefault();
				onEscape();
			}
			return;
		}
		// Leave browser shortcuts such as Alt+Left alone.
		if (e.altKey || e.ctrlKey || e.metaKey) return;
		const last = count - 1;
		const here = position();
		const target = {
			ArrowLeft: here - 1,
			ArrowDown: here - 1,
			ArrowRight: here + 1,
			ArrowUp: here + 1,
			Home: 0,
			End: last,
		}[e.key];
		if (target === undefined) return;
		e.preventDefault();
		const next = clamp(target, 0, last);
		asked.current ??= { start: from, targets: [] };
		asked.current.targets.push(next);
		select(next);
	}
	return (
		<div
			role="slider"
			tabIndex={0}
			aria-label={name}
			aria-valuemin={1}
			aria-valuemax={count}
			aria-valuenow={index + 1}
			aria-valuetext={valueText}
			aria-describedby={describedBy}
			className={`relative cursor-crosshair touch-pan-y touch-pinch-zoom select-none rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${className}`}
			onFocus={() => onFocusChange?.(true)}
			onBlur={() => {
				asked.current = null;
				onFocusChange?.(false);
			}}
			onKeyDown={onKeyDown}
			onPointerDown={(e) => {
				if (!e.isPrimary || e.button !== 0) return;
				asked.current = null;
				const mouse = e.pointerType === "mouse";
				if (mouse) preview(at(e));
				if (mouse && hoverOnly) return;
				e.currentTarget.setPointerCapture(e.pointerId);
				const mine: Press = {
					id: e.pointerId,
					x: e.clientX,
					y: e.clientY,
					stage: "waiting",
				};
				press.current = mine;
				// On the window, as the other finger may land outside the chart. It
				// only touches this press, so it does no harm if it fires later.
				window.addEventListener(
					"pointerdown",
					() => {
						if (mine.stage === "waiting") mine.stage = "pinched";
					},
					{ capture: true, once: true },
				);
			}}
			onPointerMove={(e) => {
				if (e.pointerType === "mouse") {
					preview(at(e));
					return;
				}
				const mine = press.current;
				if (mine?.id !== e.pointerId) return;
				if (mine.stage === "waiting" && Math.abs(e.clientX - mine.x) > 4)
					mine.stage = "dragging";
				if (mine.stage === "dragging") preview(at(e));
			}}
			onPointerUp={(e) => {
				const mine = press.current;
				if (mine?.id !== e.pointerId) return;
				press.current = null;
				// A vertical swipe can reach the edge of the page without a
				// pointercancel. It was still a scroll.
				const swipe =
					e.pointerType !== "mouse" &&
					Math.abs(e.clientY - mine.y) > Math.abs(e.clientX - mine.x) + 10;
				if (swipe || mine.stage === "pinched") preview(null);
				else select(at(e));
			}}
			onPointerCancel={() => {
				press.current = null;
				preview(null);
			}}
			onPointerLeave={() => {
				if (!press.current) preview(null);
			}}
		>
			<div aria-hidden="true">{children}</div>
		</div>
	);
}
