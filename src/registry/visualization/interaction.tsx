import { type PointerEvent, useRef } from "react";
import { type Frame, snap, type XY } from "@/registry/visualization/scale";

export const calm = () =>
	window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where a pointer is, in data units. `box` is the element the frame fills. */
export function dataPoint(
	{ clientX, clientY }: { clientX: number; clientY: number },
	box: Element,
	{ width, height, x, y }: Frame,
): XY {
	const rect = box.getBoundingClientRect();
	return {
		x: x.invert(((clientX - rect.left) * width) / rect.width),
		y: y.invert(((clientY - rect.top) * height) / rect.height),
	};
}

type Press = {
	id: number;
	x: number;
	stage: "waiting" | "dragging" | "pinched";
};

/**
 * Handlers for a plot the reader can press, tap or drag. A finger has to move
 * sideways or lift before it picks, so scrolling past a plot never changes it.
 * A second finger before that is a pinch, which never picks.
 */
export function usePlotPointer(
	frame: Frame,
	pick?: (point: XY) => void,
	hover?: (point: XY | null) => void,
) {
	const press = useRef<Press | null>(null);
	if (!pick && !hover) return {};
	const at = (e: PointerEvent<HTMLElement>) =>
		dataPoint(e, e.currentTarget, frame);
	// Browsers send a move when the page scrolls under a resting mouse. That
	// must not take the selection from someone using the Inspector's keys.
	const inspector = (e: PointerEvent<HTMLElement>) =>
		e.currentTarget.querySelector<HTMLElement>(":scope > input:focus");
	const choose = (e: PointerEvent<HTMLElement>) => {
		// Its blur clears the selection, so do that before picking a new one.
		inspector(e)?.blur();
		pick?.(at(e));
	};
	return {
		onPointerDown(e: PointerEvent<HTMLElement>) {
			if (!pick || !e.isPrimary || e.button !== 0) return;
			e.currentTarget.setPointerCapture(e.pointerId);
			const mine: Press = { id: e.pointerId, x: e.clientX, stage: "waiting" };
			press.current = mine;
			// On the window, as the other finger may land outside the plot. It only
			// touches this press, so it does no harm if it fires after the end.
			window.addEventListener(
				"pointerdown",
				() => {
					if (mine.stage === "waiting") mine.stage = "pinched";
				},
				{ capture: true, once: true },
			);
			if (e.pointerType === "mouse") choose(e);
		},
		onPointerMove(e: PointerEvent<HTMLElement>) {
			if (e.pointerType === "mouse" && !inspector(e)) hover?.(at(e));
			const mine = press.current;
			if (mine?.id !== e.pointerId) return;
			if (mine.stage === "waiting" && Math.abs(mine.x - e.clientX) > 4)
				mine.stage = "dragging";
			if (mine.stage === "dragging") choose(e);
		},
		onPointerUp(e: PointerEvent<HTMLElement>) {
			const mine = press.current;
			if (mine?.id === e.pointerId && mine.stage !== "pinched") choose(e);
		},
		// Also follows a cancel, when the browser takes over to scroll or zoom.
		onLostPointerCapture(e: PointerEvent<HTMLElement>) {
			if (press.current?.id === e.pointerId) press.current = null;
		},
		onPointerLeave(e: PointerEvent<HTMLElement>) {
			if (e.pointerType === "mouse" && !inspector(e)) hover?.(null);
		},
	};
}

type Stops = { min: number; max: number; step: number };

/**
 * A dot to drag along one axis. The hidden range input gives it a name, a
 * value and arrow keys. Put it in a Plot's overlay, not in the SVG.
 */
export function DragHandle({
	frame,
	axis,
	at,
	name,
	valueText,
	color,
	min,
	max,
	step,
	onChange,
}: Stops & {
	frame: Frame;
	axis: "x" | "y";
	/** The handle's place in data units. `at[axis]` is the value it changes. */
	at: XY;
	name: string;
	valueText?: string;
	color: string;
	onChange: (v: number) => void;
}) {
	// The pointer that holds the dot, and how far from the centre it picked it
	// up, so the dot doesn't jump.
	const grip = useRef<{ id: number; offset: number } | null>(null);
	const pointer = (e: PointerEvent<HTMLElement>) => {
		// Percentages below resolve against this same box.
		const box = e.currentTarget.offsetParent;
		return box ? dataPoint(e, box, frame)[axis] : at[axis];
	};
	return (
		<label
			className={`absolute grid size-11 -translate-1/2 touch-none select-none place-items-center rounded-full has-focus-visible:outline-2 has-focus-visible:outline-ring ${axis === "x" ? "cursor-ew-resize" : "cursor-ns-resize"}`}
			style={{
				left: `${(100 * frame.x(at.x)) / frame.width}%`,
				top: `${(100 * frame.y(at.y)) / frame.height}%`,
			}}
			onPointerDown={(e) => {
				// Keep the plot underneath from picking a point as well.
				e.stopPropagation();
				if (!e.isPrimary || e.button !== 0) return;
				e.currentTarget.setPointerCapture(e.pointerId);
				grip.current = { id: e.pointerId, offset: pointer(e) - at[axis] };
			}}
			onPointerMove={(e) => {
				if (grip.current?.id === e.pointerId)
					onChange(snap(pointer(e) - grip.current.offset, { min, max, step }));
			}}
			onLostPointerCapture={(e) => {
				if (grip.current?.id === e.pointerId) grip.current = null;
			}}
		>
			<input
				type="range"
				aria-label={name}
				aria-valuetext={valueText}
				className="sr-only"
				min={min}
				max={max}
				step={step}
				value={at[axis]}
				onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
			/>
			<span
				className="size-4.5 rounded-full border-[3px] bg-background"
				style={{ borderColor: color }}
			/>
		</label>
	);
}

/**
 * Keyboard and screen-reader access to a plot's data points, one per stop.
 * Put it in a Plot's overlay; the plot shows the focus ring.
 */
export function Inspector({
	name,
	count,
	index,
	select,
	valueText,
}: {
	name: string;
	count: number;
	index: number | null;
	select: (index: number | null) => void;
	valueText: (index: number) => string;
}) {
	return (
		<input
			type="range"
			aria-label={name}
			aria-valuetext={index === null ? undefined : valueText(index)}
			className="sr-only"
			min={1}
			max={count}
			value={(index ?? 0) + 1}
			onFocus={() => select(index ?? 0)}
			onBlur={() => select(null)}
			onChange={(e) => select(e.currentTarget.valueAsNumber - 1)}
		/>
	);
}
