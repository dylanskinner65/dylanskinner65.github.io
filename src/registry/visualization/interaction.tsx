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

type Handler = (e: PointerEvent<HTMLElement>) => void;
type Press<T> = XY & {
	id: number;
	held: T;
	stage: "waiting" | "dragging" | "pinched";
};

/**
 * Handlers that follow one press until it is a tap or a sideways drag. A
 * finger has to move sideways before it drags, so scrolling past never does.
 * Nor is a swipe a tap: at the end of the page, with nothing left to scroll,
 * the browser may not cancel it. A second finger before the drag is a pinch,
 * which neither drags nor taps. After that it leaves the drag alone, unless
 * the drag is `fragile`.
 */
export function usePress<T>({
	down,
	drag,
	up,
	cancel,
	fragile,
	anyDirection,
}: {
	/** What was pressed, or null to leave it to the element underneath. */
	down: (e: PointerEvent<HTMLElement>) => T | null;
	drag: (e: PointerEvent<HTMLElement>, held: T) => void;
	/** The end of a tap or a drag. */
	up?: (e: PointerEvent<HTMLElement>, held: T) => void;
	/** The end of anything else: a swipe, a pinch or a scroll. */
	cancel?: () => void;
	/** A second finger cancels a drag too, for a choice that outlives it. */
	fragile?: boolean;
	/** A mouse can start a drag up or down as well. */
	anyDirection?: boolean;
}) {
	const press = useRef<Press<T> | null>(null);
	const onPointerDown: Handler = (e) => {
		if (!e.isPrimary || e.button !== 0) return;
		const held = down(e);
		if (held === null) return;
		e.currentTarget.setPointerCapture(e.pointerId);
		const mine: Press<T> = {
			id: e.pointerId,
			x: e.clientX,
			y: e.clientY,
			held,
			stage: "waiting",
		};
		press.current = mine;
		// On the window, as the other finger may land outside the element. It only
		// touches this press, so it does no harm if it fires after the end.
		window.addEventListener(
			"pointerdown",
			() => {
				if (mine.stage === "waiting") mine.stage = "pinched";
				else if (fragile && press.current === mine) {
					mine.stage = "pinched";
					cancel?.();
				}
			},
			{ capture: true, once: true },
		);
	};
	const onPointerMove: Handler = (e) => {
		const mine = press.current;
		if (mine?.id !== e.pointerId) return;
		const across = Math.abs(e.clientX - mine.x),
			along = Math.abs(e.clientY - mine.y);
		const mouse = e.pointerType === "mouse";
		const far = mouse && anyDirection ? Math.max(across, along) : across;
		if (mine.stage === "waiting" && far > 4 && (mouse || across > along))
			mine.stage = "dragging";
		if (mine.stage === "dragging") drag(e, mine.held);
	};
	const onPointerUp: Handler = (e) => {
		const mine = press.current;
		if (mine?.id !== e.pointerId) return;
		press.current = null;
		const swiped =
			mine.stage === "waiting" &&
			e.pointerType !== "mouse" &&
			Math.abs(e.clientY - mine.y) > 10;
		if (swiped || mine.stage === "pinched") cancel?.();
		else up?.(e, mine.held);
	};
	// Follows a cancel, when the browser takes over to scroll or zoom.
	const onLostPointerCapture: Handler = (e) => {
		if (press.current?.id !== e.pointerId) return;
		press.current = null;
		cancel?.();
	};
	return { onPointerDown, onPointerMove, onPointerUp, onLostPointerCapture };
}

/** Handlers for a plot the reader can press, tap or drag. */
export function usePlotPointer(
	frame: Frame,
	pick?: (point: XY) => void,
	hover?: (point: XY | null) => void,
) {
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
	const press = usePress({
		down(e) {
			if (!pick) return null;
			if (e.pointerType === "mouse") choose(e);
			return true;
		},
		drag: choose,
		up: choose,
	});
	if (!pick && !hover) return {};
	return {
		...press,
		onPointerMove(e: PointerEvent<HTMLElement>) {
			if (e.pointerType === "mouse" && !inspector(e)) hover?.(at(e));
			press.onPointerMove(e);
		},
		onPointerLeave(e: PointerEvent<HTMLElement>) {
			if (e.pointerType === "mouse" && !inspector(e)) hover?.(null);
		},
	};
}

/** The open dot that says a point can be moved. */
const Knob = ({ color }: { color: string }) => (
	<span
		className="size-4.5 rounded-full border-[3px] bg-background"
		style={{ borderColor: color }}
	/>
);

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
			<Knob color={color} />
		</label>
	);
}

/** How close to a point a press has to be, in the frame's pixels. */
const REACH = 22;

/**
 * Several points along the horizontal axis, each like a DragHandle. Points can
 * sit closer together than a fingertip, so a press takes the nearest one.
 */
export function DragPoints({
	frame,
	y,
	values,
	name,
	color,
	min,
	max,
	step,
	arrow = step,
	onChange,
}: Stops & {
	frame: Frame;
	/** Where the points sit on the vertical axis. */
	y: number;
	values: readonly number[];
	name: (index: number) => string;
	color: string;
	/** How far an arrow key moves a point. Shift makes it one `step`. */
	arrow?: number;
	onChange: (index: number, v: number) => void;
}) {
	const pointer = (e: PointerEvent<HTMLElement>) =>
		dataPoint(e, e.currentTarget, frame).x;
	const press = usePress({
		down(e) {
			const at = pointer(e);
			const away = values.map((v) => Math.abs(frame.x(v) - frame.x(at)));
			const near = Math.min(...away);
			if (near > REACH) return null;
			e.stopPropagation();
			// The last of a pile is the one on top.
			const index = away.lastIndexOf(near);
			return { index, offset: at - values[index] };
		},
		drag: (e, { index, offset }) =>
			onChange(index, snap(pointer(e) - offset, { min, max, step })),
	});
	return (
		<div
			className="pointer-events-none absolute inset-0 select-none"
			{...press}
		>
			{values.map((value, i) => (
				<span
					// biome-ignore lint/suspicious/noArrayIndexKey: a point keeps its place in the list while its value moves, and two values can match
					key={i}
					className="pointer-events-auto absolute grid size-11 -translate-1/2 cursor-ew-resize touch-pan-y touch-pinch-zoom place-items-center rounded-full has-focus-visible:z-1 has-focus-visible:outline-2 has-focus-visible:outline-ring"
					style={{
						left: `${(100 * frame.x(value)) / frame.width}%`,
						top: `${(100 * frame.y(y)) / frame.height}%`,
					}}
				>
					<input
						type="range"
						aria-label={name(i)}
						className="sr-only"
						min={min}
						max={max}
						step={step}
						value={value}
						onKeyDown={(e) => {
							const way = /^Arrow(?:(Right|Up)|Left|Down)$/.exec(e.key);
							if (!way || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey)
								return;
							e.preventDefault();
							onChange(
								i,
								snap(value + (way[1] ? arrow : -arrow), { min, max, step }),
							);
						}}
						onChange={(e) => onChange(i, e.currentTarget.valueAsNumber)}
					/>
					<Knob color={color} />
				</span>
			))}
		</div>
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
