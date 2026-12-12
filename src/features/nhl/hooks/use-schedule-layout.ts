import { useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import type { Game } from "@/features/nhl/types";

// The site's gutters change at two breakpoints. Leave at least 400px
// for the game after the sidebar and gap, measured inside those gutters.
export function useScheduleLayout() {
	const root = useRef<HTMLDivElement>(null);
	const [split, setSplit] = useState(false);
	useLayoutEffect(() => {
		const node = root.current;
		if (!node) return;
		// Leave room for a classic scrollbar when entering the split layout.
		const measure = () => {
			const width = node.clientWidth;
			setSplit((wide) => width >= (wide ? 660 : 680));
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	}, []);
	return { root, split };
}

interface Position {
	id: number;
	y: number;
}

export function useScheduleFocus(
	split: boolean,
	showSchedule: boolean,
	selectedGameId: number | null,
	loading: boolean,
) {
	const { key } = useLocation();
	const scheduleRef = useRef<HTMLElement>(null);
	const gamesRef = useRef<HTMLAnchorElement>(null);
	const origins = useRef(new Map<string, Position>());
	const last = useRef<Position>(null);
	const wasSchedule = useRef(showSchedule);
	const wasSplit = useRef(split);
	const locate = useRef(false);

	function rememberOpening(game: Game) {
		if (split) return;
		// Back restores the originating entry. Games creates a fresh entry
		// for the watched game, which may differ from that entry's selection.
		last.current = { id: game.game_id, y: window.scrollY };
		origins.current.set(key, last.current);
	}

	useLayoutEffect(() => {
		const resized = wasSplit.current !== split;
		wasSplit.current = split;
		if (!resized && !showSchedule && wasSchedule.current) {
			window.scrollTo(0, 0);
			gamesRef.current?.focus({ preventScroll: true });
		}
		if (showSchedule && ((!split && !wasSchedule.current) || locate.current)) {
			if (loading || !scheduleRef.current) return;
			const origin =
				origins.current.get(key) ??
				(last.current?.id === selectedGameId ? last.current : null);
			const id = split ? selectedGameId : (origin?.id ?? selectedGameId);
			const card = scheduleRef.current.querySelector<HTMLElement>(
				`[data-game-id="${id}"]`,
			);
			const target =
				card ??
				scheduleRef.current.querySelector<HTMLElement>(
					"button[aria-pressed=true]",
				);
			if (!split && origin && card) window.scrollTo(0, origin.y);
			target?.focus({ preventScroll: true });
			const rect = target?.getBoundingClientRect();
			if (
				split ||
				!origin ||
				!card ||
				(rect && (rect.bottom <= 0 || rect.top >= window.innerHeight))
			)
				target?.scrollIntoView({ block: "nearest" });
			locate.current = false;
		}
		wasSchedule.current = showSchedule;
	}, [key, showSchedule, split, selectedGameId, loading]);

	return { scheduleRef, gamesRef, rememberOpening, locate };
}
