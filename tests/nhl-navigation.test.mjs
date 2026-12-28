import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { createMemoryRouter } from "react-router-dom";

const hook = registerHooks({
	resolve(specifier, context, next) {
		if (specifier.startsWith("@/features/nhl/"))
			return next(
				new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href,
				context,
			);
		return next(specifier, context);
	},
});
const { nhlLinks, nhlRoute, rememberMoment, rememberedMoment } = await import(
	"../src/features/nhl/utils/navigation.ts"
);
hook.deregister();

const a = { game_id: 11, away: { abbrev: "WSH" }, home: { abbrev: "VAN" } };
const b = { game_id: 22, away: { abbrev: "BOS" }, home: { abbrev: "DAL" } };
const day = "2026-12-07";

function fixture(t, entry) {
	const router = createMemoryRouter(
		[
			{ path: "/live-nhl" },
			{ path: "/live-nhl/:date" },
			{ path: "/live-nhl/game/:gameId/:slug?" },
		],
		{ initialEntries: [entry] },
	);
	t.after(() => router.dispose());
	const route = () =>
		nhlRoute(router.state.matches.at(-1).params, router.state.location);
	const links = (overrides) => {
		const current = route();
		return nhlLinks(router.state.location, current, {
			selectedDate: current.scheduleDate ?? day,
			selectedGame: [a, b].find(
				(game) => game.game_id === current.selectedGameId,
			),
			waitingForLink: false,
			notFound: false,
			...overrides,
		});
	};
	const follow = ({ to, ...options }) => router.navigate(to, options);
	return { router, route, links, follow };
}

function tabStorage(t) {
	const data = new Map();
	const original = Object.getOwnPropertyDescriptor(
		globalThis,
		"sessionStorage",
	);
	Object.defineProperty(globalThis, "sessionStorage", {
		configurable: true,
		value: {
			getItem: (key) => data.get(key) ?? null,
			setItem: (key, value) => data.set(key, value),
			removeItem: (key) => data.delete(key),
		},
	});
	t.after(() => {
		if (original) Object.defineProperty(globalThis, "sessionStorage", original);
		else Reflect.deleteProperty(globalThis, "sessionStorage");
	});
}

test("day stepping replaces the schedule while game history restores the exact view and moment", async (t) => {
	const { router, route, links, follow } = fixture(
		t,
		"/live-nhl/game/11/wsh-van?src=test&t=e448&view=shots&hide=1#rink",
	);
	const original = router.state.location;
	for (const next of ["2026-12-08", "2026-12-13"]) {
		await follow(links().scheduleLink(next));
		assert.equal(router.state.historyAction, "REPLACE");
		assert.equal(router.state.location.pathname, original.pathname);
		assert.equal(router.state.location.search, "?src=test&t=e448&view=shots");
		assert.equal(router.state.location.hash, "#rink");
		assert.equal(route().scheduleDate, next);
	}
	await follow(links().gameLink(b));
	assert.equal(router.state.historyAction, "PUSH");
	assert.equal(router.state.location.pathname, "/live-nhl/game/22/bos-dal");
	assert.equal(router.state.location.search, "?src=test&view=shots");
	assert.equal(router.state.location.hash, "#rink");
	await router.navigate(links().gameTarget(b, "replay", 52), {
		replace: true,
		state: links().state,
	});
	await follow(links().scheduleLink("2026-12-14"));
	await router.navigate(-1);
	assert.equal(route().selectedGameId, 11);
	assert.equal(route().view, "shots");
	assert.equal(route().eventId, 448);
	assert.equal(route().scheduleDate, "2026-12-13");
	await router.navigate(1);
	assert.equal(route().selectedGameId, 22);
	assert.equal(route().view, "replay");
	assert.equal(route().eventId, 52);
	assert.equal(route().scheduleDate, "2026-12-14");
});

test("legacy links honor the requested moment and only game switches resume open progress", async (t) => {
	tabStorage(t);
	sessionStorage.setItem("nhl:11:open", "e448");
	sessionStorage.setItem("nhl:22:open", "e900");
	sessionStorage.setItem("nhl:22:hidden", "e21");
	const { links, route, follow } = fixture(
		t,
		"/live-nhl/game/11/wsh-van?hide=1&t=e12",
	);
	assert.equal(route().eventId, 12);
	assert.equal(links().gameLink(a).to.search, "?t=e12");
	assert.equal(rememberedMoment(a.game_id), 448);
	rememberMoment(a.game_id, 12);
	await follow(links().gameLink(b));
	assert.equal(route().eventId, 900);
	await follow(links().gameLink(a));
	assert.equal(route().eventId, 12);
	rememberMoment(a.game_id, undefined);
	assert.equal(rememberedMoment(a.game_id), undefined);
	assert.equal(rememberedMoment(b.game_id), 900);
	const shared = fixture(t, "/live-nhl/game/22/bos-dal");
	assert.equal(shared.route().eventId, null);
	assert.equal(shared.links().gameLink(b).to.search, "");
});

test("browsing during a pending initial game keeps the pinned id and requested play", async (t) => {
	const { route, links, follow } = fixture(t, {
		pathname: `/live-nhl/${day}`,
		search: "?view=replay&hide=1&t=e21",
		state: { initialGameId: a.game_id },
	});
	assert.equal(route().scheduleDate, day);
	await follow(links({ selectedGame: undefined }).scheduleLink("2026-12-08"));
	assert.equal(route().selectedGameId, a.game_id);
	assert.equal(route().scheduleDate, "2026-12-08");
	assert.equal(route().eventId, 21);
	assert.equal(route().params.has("hide"), false);
	assert.equal(route().view, "replay");
});

test("invalid or missing games can recover to a date without carrying another game's event", async (t) => {
	const { route, links, follow } = fixture(
		t,
		"/live-nhl/game/bad?t=e21&hide=1&x=y#top",
	);
	assert.equal(route().selectedGameId, null);
	const next = links({ notFound: true }).scheduleLink(day);
	assert.equal(next.to.pathname, `/live-nhl/${day}`);
	assert.equal(next.to.search, "?x=y");
	assert.equal(next.to.hash, "#top");
	await follow(next);
	assert.equal(route().scheduleDate, day);
	assert.equal(route().selectedGameId, null);
	assert.equal(fixture(t, "/live-nhl/2026-02-30").route().invalidDate, true);
	assert.equal(
		fixture(t, {
			pathname: "/live-nhl",
			state: { scheduleDate: "bad" },
		}).route().scheduleDate,
		undefined,
	);
});

test("a dedicated schedule opens once, Back restores the browsed list, then the game", async (t) => {
	const { router, route, links, follow } = fixture(
		t,
		"/live-nhl/game/11/wsh-van?t=e14",
	);
	assert.equal(route().mobileSchedule, false);
	await follow(links().scheduleLink(day, true));
	await follow(links().scheduleLink("2026-12-13"));
	await follow(links().gameLink(b));
	assert.equal(route().mobileSchedule, false);
	await router.navigate(-1);
	assert.equal(route().mobileSchedule, true);
	assert.equal(route().scheduleDate, "2026-12-13");
	await router.navigate(-1);
	assert.equal(route().mobileSchedule, false);
	assert.equal(route().eventId, 14);
	assert.equal(route().scheduleDate, undefined);
});

test("a new day expires only the landing page's automatic game", () => {
	const location = {
		search: "",
		state: { initialGameId: a.game_id, scheduleDate: day },
	};
	const tomorrow = "2026-12-08";
	assert.equal(nhlRoute({}, location, day).selectedGameId, a.game_id);
	const refreshed = nhlRoute({}, location, tomorrow);
	assert.equal(refreshed.selectedGameId, null);
	assert.equal(refreshed.scheduleDate, undefined);
	const explicit = nhlRoute({ date: day }, location, tomorrow);
	assert.equal(explicit.selectedGameId, a.game_id);
	assert.equal(explicit.scheduleDate, day);
	const game = nhlRoute({ gameId: "22" }, location, tomorrow);
	assert.equal(game.selectedGameId, b.game_id);
	assert.equal(game.scheduleDate, day);
});

test("opening today's games after a load error keeps the permalink in Back history", async (t) => {
	const { router, route, links, follow } = fixture(
		t,
		"/live-nhl/game/11/wsh-van?view=shots&t=e448",
	);
	await follow(
		links({ waitingForLink: true, selectedGame: undefined }).scheduleLink(day),
	);
	assert.equal(route().scheduleDate, day);
	assert.equal(route().mobileSchedule, true);
	await router.navigate(-1);
	assert.equal(route().selectedGameId, a.game_id);
	assert.equal(route().eventId, 448);
	assert.equal(route().view, "shots");
});

test("legacy date links keep the view and game progress while browsing the schedule", async (t) => {
	tabStorage(t);
	rememberMoment(a.game_id, 71);
	const { route, links, follow, router } = fixture(
		t,
		`/live-nhl/${day}?view=replay&hide=1&src=test#rink`,
	);
	assert.equal(route().mobileSchedule, true);
	assert.equal(links().search, "?view=replay&src=test");
	await follow(links().scheduleLink("2026-12-12"));
	assert.equal(route().selectedGameId, null);
	assert.equal(route().eventId, null);
	assert.equal(route().params.has("hide"), false);
	assert.equal(rememberedMoment(a.game_id), 71);
	await follow(links().gameLink(a));
	assert.equal(route().eventId, 71);
	assert.equal(route().mobileSchedule, false);
	assert.equal(router.state.location.hash, "#rink");
	assert.equal(route().params.get("src"), "test");
	await router.navigate(-1);
	assert.equal(route().mobileSchedule, true);
	assert.equal(route().selectedGameId, null);
});

test("a missing game can step through dates on a narrow screen", async (t) => {
	const { route, links, follow } = fixture(t, "/live-nhl/game/0");
	await follow(links({ notFound: true }).scheduleLink(day));
	assert.equal(route().mobileSchedule, true);
	assert.equal(route().selectedGameId, null);
});

test("reloading a different day's mobile schedule keeps a direct return to the pinned game", async (t) => {
	const { route, links, follow } = fixture(t, {
		pathname: "/live-nhl/game/11/wsh-van",
		search: "?t=e448&hide=1&view=shots&src=test",
		hash: "#rink",
		state: { mobileSchedule: true, scheduleDate: "2026-12-11" },
	});
	const resume = links({ selectedGame: undefined }).resumeLink;
	assert.equal(resume.to.search, "?t=e448&view=shots&src=test");
	assert.equal(resume.to.hash, "#rink");
	await follow(resume);
	assert.equal(route().mobileSchedule, false);
	assert.equal(route().eventId, 448);
	assert.equal(route().params.has("hide"), false);
	assert.equal(route().view, "shots");
	assert.equal(route().scheduleDate, "2026-12-11");
});

test("a play the feed can't match keeps its link through views, dates, games and Back", async (t) => {
	tabStorage(t);
	for (const [query, id] of [
		["e9999", 9999],
		["bogus", "bogus"],
		["e", "e"],
	]) {
		const { router, route, links, follow } = fixture(
			t,
			`/live-nhl/game/11/wsh-van?t=${query}&view=replay`,
		);
		assert.equal(route().eventId, id);
		for (const view of ["timeline", "shots", "replay"])
			assert.equal(
				new URLSearchParams(
					links().gameTarget(a, view, route().eventId).search,
				).get("t"),
				query,
			);
		await follow(links().scheduleLink("2026-12-08"));
		assert.equal(route().eventId, id);
		await follow(links().gameLink(b));
		assert.equal(route().eventId, null);
		await router.navigate(-1);
		assert.equal(route().eventId, id);
	}
	assert.equal(fixture(t, "/live-nhl/game/11?t=").route().eventId, null);
});
