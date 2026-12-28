import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
	type Location,
	type NavigationType,
	useLocation,
	useNavigate,
	useNavigationType,
} from "react-router-dom";
import {
	dropDraft,
	hasDraft,
	latestState,
	putDraft,
} from "@/features/latent/utils/drafts";
import {
	closeSection,
	entryState,
	isSaved,
	type LabEntry,
	labPath,
	openSection,
	readEntry,
} from "@/features/latent/utils/lab-entry";

/** How the reader got to the entry on the screen. A new object for each. */
export interface Arrival {
	by: NavigationType;
	/** Whether the entry holds what the map was showing, as on a return. */
	saved: boolean;
	focus: string | null;
}

const arrive = (
	{ state }: Location,
	by: Arrival["by"],
	{ focus }: LabEntry,
): Arrival => ({ by, saved: isSaved(state), focus });

const keyNow = (): string => window.history.state?.key ?? "default";

/**
 * What the map shows, kept in the browser's history entry so that Back,
 * Forward and a reload bring it back. With `inAddress`, the topic and the
 * section are in the address too.
 */
export function useLabEntry(inAddress: boolean) {
	const location = useLocation();
	const navigation = useNavigationType();
	const navigate = useNavigate();
	const { pathname } = location;
	const read = () =>
		readEntry(
			inAddress ? location.search : null,
			latestState(location.key, pathname, location.state),
		);
	const [entry, setEntry] = useState(read);
	const [arrival, setArrival] = useState(() =>
		arrive(location, navigation, entry),
	);
	const [seen, setSeen] = useState(location);
	/** The entry as the reader last left it, before React has drawn it. */
	const latest = useRef(entry);
	/** The key of the history entry that `latest` belongs to. */
	const current = useRef(location.key);
	/** The keys of entries replaced by typing, which are already drawn. */
	const typed = useRef(new Set<string>());
	const leaving = useRef(false);
	const timer = useRef(0);

	// During the render, so that no frame shows one entry's list with another's
	// section, and ReadingPosition finds the page as it was left.
	if (seen !== location) {
		setSeen(location);
		const drawn = navigation === "REPLACE" && typed.current.has(location.key);
		// A link within the home page leaves its map alone.
		const same = !inAddress && navigation !== "POP" && !isSaved(location.state);
		if (!drawn && !same) {
			const next = read();
			setEntry(next);
			setArrival(arrive(location, navigation, next));
		}
	}

	/** Writes to the entry on the screen, and never to one just moved to. */
	function save() {
		window.clearTimeout(timer.current);
		timer.current = 0;
		if (keyNow() !== current.current) return;
		const { state } = window.history;
		try {
			// Not through the router, which would treat each word as a navigation.
			window.history.replaceState(
				{ ...state, usr: { ...state?.usr, ...entryState(latest.current) } },
				"",
			);
			dropDraft(current.current, pathname);
		} catch {
			// Safari limits how often this can run. The draft stays until it works.
		}
	}

	useLayoutEffect(() => {
		latest.current = entry;
	}, [entry]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: save only reads refs
	useLayoutEffect(() => {
		current.current = location.key;
		leaving.current = false;
		// So that a reload can tell a page already read from one just opened.
		// Edits that Back overtook can be written now that their entry is here.
		if (!isSaved(location.state) || hasDraft(location.key, pathname)) save();
	}, [location]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: save only reads refs
	useEffect(() => {
		const flush = () => {
			if (hasDraft(current.current, pathname)) save();
		};
		window.addEventListener("pagehide", flush);
		return () => {
			window.removeEventListener("pagehide", flush);
			window.clearTimeout(timer.current);
		};
	}, []);

	/** Saves at once, without drawing anything. For just before leaving. */
	function note(change: Partial<LabEntry>) {
		latest.current = { ...latest.current, ...change };
		save();
	}

	/** Changes this entry in place. */
	function keep(change: Partial<LabEntry>) {
		const before = latest.current;
		const next = { ...before, ...change };
		latest.current = next;
		setEntry(next);
		if (
			inAddress &&
			labPath(next) !== labPath(before) &&
			keyNow() === current.current
		) {
			dropDraft(current.current, pathname);
			navigate(labPath(next), { replace: true, state: entryState(next) });
			current.current = keyNow();
			typed.current.add(current.current);
			return;
		}
		putDraft(current.current, pathname, next);
		window.clearTimeout(timer.current);
		timer.current = window.setTimeout(save, 150);
	}

	/** Moves to an entry, which is drawn when the router gets there. */
	function move(next: LabEntry, replace: boolean) {
		navigate(labPath(next), {
			replace,
			state: { ...entryState(next), keepPosition: true },
		});
	}

	/** `focus` is the row to come back to, if a row was pressed. */
	function open(
		isOpen: boolean,
		section: string,
		named: boolean,
		focus: string | null,
	) {
		// A second press before the first one has shown would add a second step.
		if (leaving.current) return;
		const before = latest.current;
		if (isOpen && before.section === section) return;
		const { list, next } = openSection(before, isOpen, section, named, focus);
		if (list && before.section) move(list, true);
		else if (list) note(list);
		leaving.current = true;
		move(next, !list);
	}

	function close() {
		if (leaving.current) return;
		leaving.current = true;
		const next = closeSection(latest.current, window.history.state?.idx > 0);
		if (next) move(next, true);
		else navigate(-1);
	}

	return { entry, arrival, keep, note, open, close };
}
