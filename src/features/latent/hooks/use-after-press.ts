import { type RefObject, useCallback, useEffect, useRef } from "react";

// A finger's click comes a moment after it lifts. If none comes, it was a drag.
const CLICK_WAIT = 300;

/**
 * Returns a function that runs a task at once, or when the press now under way
 * inside `area` is over. A press is only a click once it is let go, and there
 * is no click if the button under it has been replaced by then. A press that
 * turns into a scroll, a drag or a menu ends without one. `onPress` runs as any
 * press starts, and mustn't change between renders.
 */
export function useAfterPress(
	area: RefObject<HTMLElement | null>,
	onPress: () => void,
) {
	/** The pointer or key that is down. */
	const press = useRef<number | string | null>(null);
	const held = useRef<(() => void) | null>(null);

	useEffect(() => {
		const listeners = new AbortController();
		const on = <K extends keyof WindowEventMap>(
			type: K,
			listener: (event: WindowEventMap[K]) => void,
		) => window.addEventListener(type, listener, { signal: listeners.signal });
		let timer = 0;

		function start(by: number | string, target: EventTarget | null) {
			if (!(target instanceof Node) || !area.current?.contains(target)) return;
			window.clearTimeout(timer);
			press.current = by;
			onPress();
		}
		function finish() {
			window.clearTimeout(timer);
			press.current = null;
			const task = held.current;
			held.current = null;
			task?.();
		}
		function lift(by: number | string) {
			if (press.current !== by) return;
			window.clearTimeout(timer);
			timer = window.setTimeout(finish, CLICK_WAIT);
		}

		on("pointerdown", (e) => {
			if (e.isPrimary && e.button === 0) start(e.pointerId, e.target);
		});
		on("pointerup", (e) => lift(e.pointerId));
		on("pointercancel", (e) => {
			if (press.current === e.pointerId) finish();
		});
		// Space clicks a button when it comes up. Enter does as it goes down.
		on("keydown", (e) => {
			if (e.key === " ") start(e.key, e.target);
		});
		on("keyup", (e) => lift(e.key));
		// These bubble, so the button has already had its click.
		on("click", finish);
		on("contextmenu", finish);
		// Whatever is still down when the window loses focus may never come up.
		on("blur", finish);
		return () => {
			window.clearTimeout(timer);
			press.current = null;
			held.current = null;
			listeners.abort();
		};
	}, [area, onPress]);

	return useCallback((task: () => void) => {
		if (press.current === null) task();
		else held.current = task;
	}, []);
}
