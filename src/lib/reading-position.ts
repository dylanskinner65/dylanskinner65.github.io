/**
 * Where a reader is on a page: how far down, and what has focus. The router
 * saves this for each history entry (`src/app/reading-position.tsx`).
 */

interface Source {
	href: string;
	/** Which of the links with that address, counting from the top. */
	nth: number;
}

export interface Position {
	y: number;
	/** The link the reader left by. Controls aren't saved, so a slider can't
	 * take focus back and change when an arrow key was meant to scroll. */
	source?: Source;
}

const LIMIT = 100;
const STORE = "reading-positions";
/** Input that means the reader has taken over from an unfinished move. */
const INPUT = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

const linksTo = (href: string) =>
	[...document.querySelectorAll("a[href]")].filter(
		(link) => link.getAttribute("href") === href,
	) as HTMLElement[];

export function onScreen(element: Element) {
	const { top, bottom, width } = element.getBoundingClientRect();
	return width > 0 && bottom > 0 && top < window.innerHeight;
}

/** `link` as something that can be found again once the page is rebuilt. */
function linkSource(link?: Element | null): Source | undefined {
	const href = link?.getAttribute("href");
	// A link the reader has scrolled away from is no longer where they are, and
	// links in the menu and the search box are gone once those close.
	if (!link || !href || !onScreen(link) || link.closest("[role=dialog]"))
		return;
	return { href, nth: linksTo(href).indexOf(link as HTMLElement) };
}

/** The position to save, given the link the reader has just followed. */
export function currentPosition(followed?: Element): Position {
	return {
		y: window.scrollY,
		source: linkSource(followed) ?? linkSource(document.activeElement),
	};
}

function focus(element: HTMLElement) {
	// tabIndex is -1 on anything that can't take focus by itself.
	if (element.tabIndex < 0) element.tabIndex = -1;
	element.focus({ preventScroll: true });
}

/**
 * What a fragment leads to. Markdown marks some places with an empty <a> or
 * <span>, which has nothing to look at or read out, so use the block it is in
 * or, when that is empty too, the heading after it.
 */
export function fragmentTarget(hash: string): HTMLElement | null {
	let id = hash.slice(1);
	try {
		id = decodeURIComponent(id);
	} catch {
		// A stray % is part of the id.
	}
	const marker = id ? document.getElementById(id) : null;
	const block = marker?.matches("a, span") && marker.closest("p, li");
	if (!block) return marker;
	return block.textContent?.trim()
		? (block as HTMLElement)
		: ((block.nextElementSibling as HTMLElement | null) ?? marker);
}

/** How long to watch a page that is still loading, or images above a target. */
const WAIT = 10_000;
const HOLD = 2000;

/** Stops watching the page for the current move. */
let stop = () => {};
/** The same, for when the reader uses the page. Does nothing between moves. */
let release = () => {};
const onInput = () => release();

/**
 * Listens for the reader's input until the returned function is called. Do this
 * once, before a page is drawn: WebKit works out the style of every element
 * again when the window gains its first wheel listener or loses its last, which
 * takes a third of a second on a long post.
 */
export function watchInput() {
	const options = { capture: true, passive: true };
	for (const type of INPUT) window.addEventListener(type, onInput, options);
	return () => {
		for (const type of INPUT)
			window.removeEventListener(type, onInput, options);
	};
}

/** Starts the current move again, while what it needs hasn't loaded. */
let retry: (() => void) | null = null;
/** Where the current move left the scroll and the focus, and the page's height
 * at the time. */
let left = Number.NaN;
let height = 0;
let held: Element | null = null;

function noteScroll() {
	left = window.scrollY;
	height = document.documentElement.scrollHeight;
}

/**
 * Whether the reader has scrolled, rather than a move or the page itself. A
 * figure that is drawn again can make the page shorter for a moment, which
 * pulls the scroll up and leaves it there once the page has grown back.
 */
function hasScrolled() {
	const pulledUp =
		window.scrollY < left && document.documentElement.scrollHeight !== height;
	return Math.abs(window.scrollY - left) > 1 && !pulledUp;
}

function onScroll() {
	if (hasScrolled()) stopMoving();
	else noteScroll();
}

function finish() {
	retry = null;
	window.removeEventListener("scroll", onScroll);
	document.removeEventListener("input", stopMoving, true);
}

/** Give up a move, because the reader has moved, typed or left the page. */
export function stopMoving() {
	stop();
	finish();
}

const isWaiting = () => retry !== null;

/** True while a move waits for content, when the position isn't the reader's. */
export const isMoving = () => isWaiting() && !hasScrolled();

/**
 * An article's text can arrive long after a move stopped watching for it, or
 * only once the reader has pressed "Try again". Finish the move then, unless
 * they have scrolled, typed or put the focus somewhere else in the meantime.
 */
export function contentReady() {
	if (!retry) return;
	const active = document.activeElement;
	if (hasScrolled() || (active && active !== document.body && active !== held))
		stopMoving();
	else retry();
}

/**
 * Call this as the reader asks for the text again. They may have scrolled to
 * reach the button, so ask for the section in the address again as well.
 */
export function contentRetried() {
	if (!isMoving() && window.location.hash) moveToFragment(window.location.hash);
}

/**
 * Runs `place` until what it needs has loaded, then keeps its result while
 * images above it take up their space. `place` returns how long to do that, or
 * 0 while something is missing. Any input stops it from watching the page, so
 * a late image never moves someone who has started reading.
 */
function move(place: () => number, again: () => void) {
	stopMoving();
	let travelling = false;
	let missed = false;
	// The browser's own correction would be added to ours.
	const { style } = document.documentElement;
	style.overflowAnchor = "none";
	let timer = 0;
	let frame = 0;
	const observer = new ResizeObserver(() => update());
	const mutations = new MutationObserver(() => update());
	const end = () => {
		observer.disconnect();
		mutations.disconnect();
		window.clearTimeout(timer);
		cancelAnimationFrame(frame);
		release = () => {};
		style.overflowAnchor = "";
	};
	function run() {
		const hold = place();
		held = document.activeElement;
		if (hold && retry) {
			finish();
			mutations.disconnect();
			window.clearTimeout(timer);
			timer = window.setTimeout(end, hold);
		}
		noteScroll();
		cancelAnimationFrame(frame);
		if (!hold) return;
		// A smooth scroll is still on its way. Note where it stops.
		let same = 0;
		travelling = true;
		missed = false;
		const rest = () => {
			// A smooth scroll can take a few frames to set off.
			same = window.scrollY === left ? same + 1 : 0;
			noteScroll();
			if (same < 5) {
				frame = requestAnimationFrame(rest);
				return;
			}
			travelling = false;
			if (missed) run();
		};
		frame = requestAnimationFrame(rest);
	}
	function update() {
		if (!retry && travelling) missed = true;
		else if (hasScrolled()) stopMoving();
		else run();
	}
	stop = end;
	release = end;
	retry = again;
	window.addEventListener("scroll", onScroll, { passive: true });
	document.addEventListener("input", stopMoving, true);
	timer = window.setTimeout(end, WAIT);
	run();
	observer.observe(document.body);
	if (isWaiting())
		mutations.observe(document.body, { childList: true, subtree: true });
}

const inDialog = (element: EventTarget | null) =>
	element instanceof Element && element.closest("[role=dialog]") !== null;

/** Shows the top of a page that has just been opened, or opened again. */
export function moveToTop() {
	stopMoving();
	window.scrollTo({ top: 0, behavior: "instant" });
	focusVisible("", false);
	fixReturnedFocus();
}

/**
 * The search box closes after the page has changed. It then gives the focus
 * back to what had it before, which can be far down a page that is still the
 * same. A key pressed while the box fades out doesn't end the wait, but once
 * it has gone, a key means the reader is moving the focus. Focus on something
 * the reader can see is left alone.
 */
function fixReturnedFocus() {
	const closing = document.querySelector("[role=dialog]");
	let chosen: HTMLElement | null = null;
	let frame = 0;
	const focused = ({ target }: FocusEvent) => {
		if (!(target instanceof HTMLElement)) return;
		if (inDialog(target)) {
			// Another dialog, opened since, looks after its own focus.
			if (!closing?.contains(target)) end();
			return;
		}
		if (closing?.isConnected) {
			// The reader has moved on before the box has gone.
			chosen = target;
			return;
		}
		end();
		// A browser scrolls to what a Tab reaches only after this event.
		frame = requestAnimationFrame(() => {
			if (document.activeElement !== target || onScreen(target)) return;
			if (chosen?.isConnected && onScreen(chosen)) focus(chosen);
			else focusVisible("", false);
		});
	};
	const pressed = () => {
		if (!closing?.isConnected) end();
	};
	const end = () => {
		document.removeEventListener("focusin", focused);
		document.removeEventListener("keydown", pressed, true);
		cancelAnimationFrame(frame);
	};
	stop = end;
	document.addEventListener("focusin", focused);
	document.addEventListener("keydown", pressed, true);
}

/** Scrolls to a fragment and focuses it, so the next Tab continues from there. */
export function moveToFragment(hash: string, animate = false) {
	let focused = false;
	const place = () => {
		const target = fragmentTarget(hash);
		if (!target) return 0;
		if (!focused) focus(target);
		focused = true;
		const figure = target.dataset.scroll === "start";
		target.scrollIntoView({
			block: figure ? "start" : "center",
			behavior:
				animate &&
				!figure &&
				!window.matchMedia("(prefers-reduced-motion: reduce)").matches
					? "smooth"
					: "instant",
		});
		return HOLD;
	};
	move(place, () => moveToFragment(hash));
}

/**
 * Focus something the reader can see when Back leaves the focus off screen.
 * With `lost`, do the same when nothing on the page has it.
 */
function focusVisible(hash: string, lost: boolean) {
	const active = document.activeElement;
	if (!active || active === document.body) {
		if (!lost) return;
	} else if (onScreen(active) || inDialog(active)) return;
	const target = fragmentTarget(hash);
	const heading =
		target && onScreen(target)
			? target
			: [
					...document.querySelectorAll<HTMLElement>("main :is(h1, h2, h3, h4)"),
				].find(onScreen);
	if (heading) focus(heading.closest("a") ?? heading);
	else if (active instanceof HTMLElement) active.blur();
}

/** Puts a history entry back as it was left. */
export function restorePosition(position: Position, hash: string) {
	const { y, source } = position;
	let focused = false;
	const place = () => {
		// The links around an article are there before its text, but they aren't
		// where the reader left them yet.
		if (document.querySelector("[data-awaiting-text]")) {
			window.scrollTo({ top: 0, behavior: "instant" });
			return 0;
		}
		window.scrollTo({ top: y, behavior: "instant" });
		const reached = Math.abs(window.scrollY - y) <= 1;
		const link = source && linksTo(source.href)[source.nth];
		if (link && !focused && !document.querySelector("[role=dialog]")) {
			focus(link);
			focused = true;
		} else if (!focused) focusVisible(hash, reached && y > 0);
		// At another width the link can be somewhere else, and the page too short
		// to scroll as far as before. Seeing the link matters more than the offset.
		if (link && focused && !onScreen(link))
			link.scrollIntoView({ block: "center", behavior: "instant" });
		if (source && !focused) return 0;
		if (reached) return HOLD;
		// Images may still make the page long enough.
		return focused ? WAIT : 0;
	};
	move(place, () => restorePosition(position, hash));
}

const positions = new Map<string, Position>();

export function savePosition(entry: string, position: Position) {
	positions.delete(entry);
	positions.set(entry, position);
	const [oldest] = positions.keys();
	if (positions.size > LIMIT) positions.delete(oldest);
}

export const savedPosition = (entry: string) => positions.get(entry);

/** Keep positions through a reload, or a visit to another site. */
export function storePositions() {
	try {
		sessionStorage.setItem(STORE, JSON.stringify([...positions]));
	} catch {
		// Storage may be disabled. Back still works until the page is left.
	}
}

export function loadPositions() {
	try {
		const stored = JSON.parse(sessionStorage.getItem(STORE) ?? "[]");
		for (const [entry, position] of stored) positions.set(entry, position);
	} catch {
		// Nothing usable was stored.
	}
}
