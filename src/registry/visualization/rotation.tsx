import { MoveHorizontal, Pause, Play, RotateCcw } from "lucide-react";
import {
	type KeyboardEvent,
	type PointerEvent,
	useCallback,
	useEffect,
	useState,
} from "react";
import { Button } from "@/components/ui/button";
import { calm, usePress } from "@/registry/visualization/interaction";
import { clamp } from "@/registry/visualization/scale";

/** Which way a surface faces, in degrees. */
export type View = { angle: number; tilt: number };

/** Degrees per second. A full turn takes 45 seconds. */
const SPEED = 8;
/** At most 40 drawings a second, and no jump after a slow one. */
const FRAME = 25;
const LONGEST = 64;
/** Degrees for a drag across the whole drawing. */
const ACROSS = 300;
const DOWN = 100;
/** Short of edge-on and of straight down, where the shape stops reading. */
const LOWEST = 8;
const HIGHEST = 78;

export const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;

/** A view after its near side moves right and down by some degrees. */
export const turned = (
	{ angle, tilt }: View,
	right: number,
	down: number,
): View => ({
	angle: wrap(angle - right),
	tilt: down ? clamp(tilt + down, LOWEST, HIGHEST) : tilt,
});

/**
 * The view of one 3D drawing. It turns slowly while it is on screen, until the
 * reader takes hold of it or pauses it. Call this once in every figure that
 * turns, so that none of them can move or stop another.
 *
 * Draw from `angle` and `tilt`, put a RotationHandle over the drawing and
 * RotationControls under it, and call `reset` from the figure's own reset. The
 * view doesn't depend on what is drawn, so changing the shape keeps it.
 */
export function useRotation({
	initialAngle,
	initialTilt = 30,
	fixedTilt = false,
}: {
	/** A smaller angle turns the near side of the drawing to the right. */
	initialAngle: number;
	/** 0 is edge-on and 90 is straight down. Keep it between 8 and 78. */
	initialTilt?: number;
	/** The reader can turn the drawing but not tilt it. */
	fixedTilt?: boolean;
}) {
	const [view, setView] = useState<View>({
		angle: initialAngle,
		tilt: initialTilt,
	});
	const [playing, setPlaying] = useState(
		() => typeof window !== "undefined" && !calm(),
	);
	const [seen, setSeen] = useState(false);

	// Asking for less motion later stops it too. Taking that back doesn't start
	// it again, as the reader may have been glad of the rest.
	useEffect(() => {
		const query = window.matchMedia("(prefers-reduced-motion: reduce)");
		const stop = () => {
			if (query.matches) setPlaying(false);
		};
		query.addEventListener("change", stop);
		return () => query.removeEventListener("change", stop);
	}, []);

	/** For the element the drawing fills. Without it, nothing turns. */
	const ref = useCallback((el: HTMLElement | null) => {
		if (!el) return;
		const observer = new IntersectionObserver((entries) =>
			setSeen(entries[entries.length - 1].isIntersecting),
		);
		observer.observe(el);
		return () => {
			observer.disconnect();
			setSeen(false);
		};
	}, []);

	// Out of sight there are no frames at all, and the clock starts afresh on the
	// way back, so the drawing carries on from where it was.
	useEffect(() => {
		if (!playing || !seen) return;
		let id = 0,
			last: number | null = null;
		const tick = (now: number) => {
			id = requestAnimationFrame(tick);
			last ??= now;
			const passed = now - last;
			if (passed < FRAME) return;
			last = now;
			const step = (SPEED * Math.min(passed, LONGEST)) / 1000;
			setView((v) => turned(v, -step, 0));
		};
		const start = () => {
			cancelAnimationFrame(id);
			last = null;
			if (!document.hidden) id = requestAnimationFrame(tick);
		};
		start();
		document.addEventListener("visibilitychange", start);
		return () => {
			cancelAnimationFrame(id);
			document.removeEventListener("visibilitychange", start);
		};
	}, [playing, seen]);

	const pause = () => setPlaying(false);
	const resume = () => setPlaying(true);
	/** The first view, held still. */
	const reset = () => {
		pause();
		setView({ angle: initialAngle, tilt: initialTilt });
	};
	/** Moves the near side right and down by some degrees, and holds it there. */
	const turn = (right: number, down = 0) => {
		pause();
		setView((v) => turned(v, right, fixedTilt ? 0 : down));
	};

	// A finger that goes on to scroll or pinch also starts with a press, so
	// nothing stops until usePress has told them apart.
	const handlers = usePress<{ x: number; y: number; from: View | null }>({
		down: (e) => ({ x: e.clientX, y: e.clientY, from: null }),
		drag(e: PointerEvent<HTMLElement>, held) {
			// It may have turned since the press, so start from where it is now.
			held.from ??= view;
			pause();
			const { width, height } = e.currentTarget.getBoundingClientRect();
			setView(
				turned(
					held.from,
					((e.clientX - held.x) * ACROSS) / width,
					fixedTilt ? 0 : ((e.clientY - held.y) * DOWN) / height,
				),
			);
		},
		up: pause,
		anyDirection: !fixedTilt,
	});

	return {
		...view,
		initialAngle,
		fixedTilt,
		playing,
		pause,
		resume,
		reset,
		turn,
		ref,
		handlers,
	};
}

export type Rotation = ReturnType<typeof useRotation>;

/** Degrees right and down for a key, or null for a key that does neither. */
export function keyTurn(
	{ key, shiftKey }: { key: string; shiftKey: boolean },
	fixedTilt: boolean,
): [right: number, down: number] | null {
	const by = shiftKey ? 1 : 5;
	if (key === "ArrowRight") return [by, 0];
	if (key === "ArrowLeft") return [-by, 0];
	// With no tilt to change, up and down do what they do on any slider.
	if (key === "ArrowUp") return fixedTilt ? [by, 0] : [0, -by];
	if (key === "ArrowDown") return fixedTilt ? [-by, 0] : [0, by];
	return null;
}

/**
 * The surface a reader drags, laid over a drawing. Put it last in a box with
 * `position: relative` that the drawing fills. The hidden range input gives it
 * a name, a value and keys. It leaves scrolling and pinching to the page.
 */
export function RotationHandle({
	rotation,
	name,
}: {
	rotation: Rotation;
	/** What a screen reader calls it, such as "Rotate the bowl". */
	name: string;
}) {
	const { angle, tilt, playing, fixedTilt, initialAngle, turn, reset } =
		rotation;
	const right = Math.round(wrap(initialAngle - angle + 180) - 180);
	// While it turns, the value stays put. A focused range would otherwise be
	// read out several times a second.
	const value = playing ? 0 : right;
	const side = right < 0 ? "left" : "right";
	const text = `Turned ${Math.abs(right)} degrees ${side}${fixedTilt ? "" : `, tilted ${Math.round(tilt)} degrees`}`;
	return (
		<div
			ref={rotation.ref}
			data-view={`${angle.toFixed(1)} ${tilt.toFixed(1)}`}
			// Safari scrolls the page to follow a moving shape in an SVG that is
			// partly off screen, so the drawing beside this can't be its anchor.
			className="absolute inset-0 [:has(>&)_svg]:[overflow-anchor:none] cursor-grab touch-pan-y touch-pinch-zoom select-none active:cursor-grabbing has-focus-visible:outline-2 has-focus-visible:outline-ring"
			{...rotation.handlers}
		>
			<input
				type="range"
				aria-label={name}
				aria-valuetext={playing ? "Turning by itself" : text}
				className="sr-only top-1/2"
				min={-180}
				max={180}
				value={value}
				onKeyDown={(e: KeyboardEvent) => {
					if (e.altKey || e.metaKey || e.ctrlKey) return;
					const by = keyTurn(e, fixedTilt);
					if (!by && e.key !== "Home") return;
					e.preventDefault();
					if (by) turn(...by);
					else reset();
				}}
				// Page Up, or a swipe with a phone's screen reader.
				onChange={(e) => turn(e.currentTarget.valueAsNumber - value)}
			/>
		</div>
	);
}

/** The row under a drawing that turns: how to move it, pause and reset. */
export function RotationControls({ rotation }: { rotation: Rotation }) {
	const { playing, pause, resume, reset } = rotation;
	const Icon = playing ? Pause : Play;
	return (
		<div className="flex min-h-11 items-center gap-1 text-xs text-muted-foreground @sm:text-sm">
			<span className="mr-auto flex items-center gap-2">
				<MoveHorizontal
					aria-hidden="true"
					className="hidden size-4 @xs:block"
				/>
				Drag to rotate
			</span>
			{/* As wide as its longer name, so nothing shifts when it changes. */}
			<Button
				type="button"
				variant="muted"
				size="xs"
				className="h-11 w-32"
				onClick={playing ? pause : resume}
			>
				<Icon aria-hidden="true" />
				{playing ? "Pause rotation" : "Resume rotation"}
			</Button>
			<Button
				type="button"
				variant="muted"
				size="xs"
				className="h-11 min-w-11"
				aria-label="Reset view"
				onClick={reset}
			>
				<RotateCcw aria-hidden="true" />
				<span className="hidden @sm:inline">Reset view</span>
			</Button>
		</div>
	);
}
