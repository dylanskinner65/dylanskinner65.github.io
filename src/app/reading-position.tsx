import { useEffect, useLayoutEffect, useRef } from "react";
import {
	createPath,
	type Location,
	useLocation,
	useNavigate,
	useNavigationType,
} from "react-router-dom";
import {
	currentPosition,
	isMoving,
	loadPositions,
	moveToFragment,
	moveToTop,
	restorePosition,
	savedPosition,
	savePosition,
	stopMoving,
	storePositions,
	watchInput,
} from "@/lib/reading-position";

const isNhl = ({ pathname }: Location) => /^\/live-nhl(\/|$)/.test(pathname);

/** Live NHL keeps one page open while its address moves between games. */
const pageOf = (location: Location) =>
	isNhl(location) && location.pathname !== "/live-nhl/performance"
		? "/live-nhl"
		: location.pathname;

// The path tells apart entries the browser made, which all have the same key.
const entryOf = (location: Location) =>
	`${location.key} ${createPath(location)}`;

/** Whether a click opens the link in this tab, whoever handles it. */
const opensHere = (event: MouseEvent, link: HTMLAnchorElement) =>
	!event.button &&
	!event.metaKey &&
	!event.ctrlKey &&
	!event.shiftKey &&
	!event.altKey &&
	!link.hasAttribute("download") &&
	(!link.target || link.target === "_self");

/** Only a reload or a return from another site has a position to go back to. */
function resumed() {
	const [entry] = performance.getEntriesByType(
		"navigation",
	) as PerformanceNavigationTiming[];
	return entry?.type === "reload" || entry?.type === "back_forward";
}

/**
 * Decides where each navigation leaves the reader. A new page starts at its
 * title, a fragment takes focus as well as the scroll, and Back and Forward
 * return to the position and link that entry was left with. In-place changes,
 * such as typing in Search or picking a code tab, replace the entry and move
 * nothing. Live NHL places its own scroll and focus.
 *
 * Render it before the routes: its cleanup then runs while the old page is
 * still there to be measured, and its effect before the new page's own.
 */
export function ReadingPosition() {
	const location = useLocation();
	const navigation = useNavigationType();
	const navigate = useNavigate();
	const previous = useRef<Location>(null);
	// The link behind the next navigation, until that happens.
	const followed = useRef<{ to: string; link: Element }>(null);

	// Before the first move, which can be to a section of an article.
	useLayoutEffect(watchInput, []);

	useLayoutEffect(() => {
		const from = previous.current;
		previous.current = location;
		// The browser remembers this setting for each entry.
		window.history.scrollRestoration = isNhl(location) ? "auto" : "manual";
		if (from !== location) arrive(from);

		function arrive(from: Location | null) {
			if (!from) loadPositions();
			if (navigation === "POP") {
				if (isNhl(location)) {
					stopMoving();
					return;
				}
				const saved =
					from || resumed() ? savedPosition(entryOf(location)) : undefined;
				if (saved) {
					restorePosition(saved, location.hash);
					return;
				}
				if (from && (!location.hash || pageOf(from) !== pageOf(location)))
					moveToTop();
				if (location.hash) moveToFragment(location.hash);
				return;
			}
			const newPage = !from || pageOf(from) !== pageOf(location);
			// Asking for the same search, or the article being read, starts it again.
			const newStart =
				navigation === "PUSH" &&
				!isNhl(location) &&
				// A step that opens something in place, such as a section on the map.
				!location.state?.keepPosition &&
				(!location.hash || from?.search !== location.search);
			if (newPage || newStart) moveToTop();
			if (
				location.hash &&
				!isNhl(location) &&
				(newPage || from.hash !== location.hash)
			)
				moveToFragment(location.hash, !newPage);
		}

		return () => {
			// A click counts for one navigation. Left for later, it would send a
			// Back or Forward to a link the reader has since scrolled away from.
			const click = followed.current;
			followed.current = null;
			const link = click?.to === window.location.href ? click.link : undefined;
			// A position the page never reached is not worth saving, unless the
			// reader has used the page as it is.
			if (isNhl(location) || (isMoving() && !link?.closest("main"))) return;
			savePosition(entryOf(location), currentPosition(link));
		};
	}, [location, navigation]);

	useEffect(() => {
		function click(event: MouseEvent) {
			const link =
				event.target instanceof Element && event.target.closest("a[href]");
			// Any other click means an earlier one led nowhere.
			followed.current = null;
			if (!(link instanceof HTMLAnchorElement) || !opensHere(event, link))
				return;
			const hash = link.getAttribute("href") ?? "";
			const fragment =
				hash.startsWith("#") && !isNhl(location) && !event.defaultPrevented;
			if (fragment) event.preventDefault();
			if (fragment && hash === location.hash) {
				moveToFragment(hash, true);
				return;
			}
			// Safari doesn't focus a link that is clicked, so note it here. The
			// router has already handled its own links, by preventing the default.
			followed.current = { to: link.href, link };
			// Through the router, each jump gets a history entry of its own.
			if (fragment) navigate({ search: location.search, hash });
		}
		function leave() {
			if (!isNhl(location) && !isMoving())
				savePosition(
					entryOf(location),
					currentPosition(followed.current?.link),
				);
			storePositions();
		}
		document.addEventListener("click", click);
		window.addEventListener("pagehide", leave);
		return () => {
			document.removeEventListener("click", click);
			window.removeEventListener("pagehide", leave);
		};
	}, [location, navigate]);

	return null;
}
