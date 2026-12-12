import type { Location } from "react-router-dom";
import type { Game } from "@/features/nhl/types";
import {
	type GameView,
	gamePath,
	gameSearch,
	isNhlDate,
	nhlDate,
	parseGameId,
	parseMoment,
} from "@/features/nhl/utils/links";

// The URL is always authoritative for the game and moment. Only explicit game
// switches consult tab-local progress, with separate histories for spoilers.
function progressKey(id: number, hidden: boolean) {
	return `nhl:${id}:${hidden ? "hidden" : "open"}`;
}

export function rememberMoment(
	id: number,
	hidden: boolean,
	eventId: number | undefined,
) {
	const key = progressKey(id, hidden);
	try {
		if (eventId === undefined) sessionStorage.removeItem(key);
		else sessionStorage.setItem(key, `e${eventId}`);
	} catch {
		// Storage may be disabled. The URL and browser history still work.
	}
}

export function rememberedMoment(id: number, hidden: boolean) {
	try {
		return (
			parseMoment(sessionStorage.getItem(progressKey(id, hidden))) ?? undefined
		);
	} catch {
		return undefined;
	}
}

interface ScheduleState {
	scheduleDate?: string;
	initialGameId?: number;
	mobileSchedule?: boolean;
}

export function nhlRoute(
	{ date, gameId }: { date?: string; gameId?: string },
	{ state, search }: Location<ScheduleState | null>,
	openedOn = nhlDate(),
) {
	const params = new URLSearchParams(search);
	const requested = params.get("view");
	const view: GameView =
		requested === "replay" || requested === "shots" ? requested : "timeline";
	const invalidDate = Boolean(date && !isNhlDate(date));
	const linked = Boolean(gameId);
	// Reloading the landing page should resolve today's slate again. Preserve
	// explicit dates, game links and games still being watched across midnight.
	const expired =
		!date && !linked && state?.scheduleDate && state.scheduleDate < openedOn;
	const initialId = invalidDate || expired ? undefined : state?.initialGameId;
	const scheduleDate = expired ? undefined : state?.scheduleDate;
	return {
		params,
		view,
		hideFuture: params.get("hide") === "1",
		eventId: parseMoment(params.get("t")),
		linked,
		invalidDate,
		selectedGameId: linked
			? parseGameId(gameId)
			: initialId !== undefined && Number.isSafeInteger(initialId)
				? initialId
				: null,
		scheduleDate: invalidDate
			? undefined
			: (date ??
				(scheduleDate && isNhlDate(scheduleDate) ? scheduleDate : undefined)),
		mobileSchedule: state?.mobileSchedule ?? !linked,
	};
}

export function nhlLinks(
	location: Location<ScheduleState | null>,
	route: ReturnType<typeof nhlRoute>,
	{
		selectedDate,
		selectedGame,
		notFound,
		waitingForLink,
	}: {
		selectedDate: string;
		selectedGame?: Game;
		notFound: boolean;
		waitingForLink: boolean;
	},
) {
	const { pathname, search, hash } = location;
	const { params, view, hideFuture, eventId, selectedGameId } = route;
	const state = {
		...location.state,
		initialGameId: undefined,
		scheduleDate: selectedDate,
		mobileSchedule: route.mobileSchedule,
	};
	const daySearch = gameSearch(view, undefined, hideFuture, params);

	function gameTarget(
		game: Game,
		nextView: GameView,
		moment: number | undefined,
		hidden: boolean,
	) {
		return {
			pathname: gamePath(game.game_id, game.away.abbrev, game.home.abbrev),
			search: gameSearch(nextView, moment, hidden, params),
			hash,
		};
	}

	// Spread these props onto a Router Link or pass to navigate(to, options).
	function gameLink(game: Game) {
		const current = game.game_id === selectedGameId;
		const moment = current
			? (eventId ?? undefined)
			: rememberedMoment(game.game_id, hideFuture);
		return {
			to: gameTarget(game, view, moment, hideFuture),
			state: { ...state, mobileSchedule: false },
			replace: current && !route.mobileSchedule,
		};
	}

	// Opening a dedicated schedule is a navigation. Browsing within it,
	// including to a nearby non-empty day, only updates that entry.
	function scheduleLink(day: string, openMobile = false) {
		// A failed permalink remains reachable with Back after opening today's games.
		const openSchedule = openMobile || waitingForLink;
		let to = { pathname: `/live-nhl/${day}`, search: daySearch, hash };
		if (selectedGameId !== null && !notFound && !waitingForLink) {
			// A bare date may still be loading its first game's feed.
			to = selectedGame
				? gameTarget(selectedGame, view, eventId ?? undefined, hideFuture)
				: {
						pathname: route.linked
							? pathname
							: `/live-nhl/game/${selectedGameId}`,
						search,
						hash,
					};
		}
		return {
			to,
			state: {
				...state,
				scheduleDate: day,
				mobileSchedule: openSchedule || notFound || route.mobileSchedule,
			},
			replace: !openSchedule,
			preventScrollReset: true,
		};
	}

	// A schedule can change spoiler mode before any feed has loaded. Do
	// not transfer the open game's play into the hidden history (or vice versa).
	function scoreLink() {
		const moment =
			selectedGameId === null
				? undefined
				: rememberedMoment(selectedGameId, !hideFuture);
		return {
			to: {
				pathname,
				search: gameSearch(view, moment, !hideFuture, params),
				hash,
			},
			state: location.state,
			replace: true,
			preventScrollReset: true,
		};
	}

	// A reloaded schedule may no longer have the previous game in its cache.
	const resumeLink =
		route.linked && selectedGameId !== null && !notFound && !waitingForLink
			? {
					to: { pathname, search, hash },
					state: { ...state, mobileSchedule: false },
				}
			: null;
	return {
		state,
		gameTarget,
		gameLink,
		scheduleLink,
		daySearch,
		scoreLink,
		resumeLink,
	};
}
