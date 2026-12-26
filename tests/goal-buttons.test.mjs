import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { runnerImport } from "vite";
import fixture from "./fixtures/nhl-2026020485.json" with { type: "json" };

// One entry, so the chart and the provider share a theme context.
const entry = {
	name: "goal-buttons",
	resolveId: (id) => (id === "goal-buttons" ? id : undefined),
	load: (id) =>
		id === "goal-buttons"
			? `export * from "@/components/theme-provider";
export * from "@/components/ui/button";
export * from "@/features/nhl/components/win-probability-chart";
export * from "@/features/nhl/utils/normalize";`
			: undefined,
};
const {
	Button,
	ThemeProvider,
	WinProbabilityChart,
	normalizeDetail,
	normalizeGame,
} = (
	await runnerImport("goal-buttons", {
		plugins: [entry],
		resolve: { alias: { "@": resolve("src") } },
	})
).module;

// The fixture ends on its only goal. Two more leave a goal on either side.
const goal = fixture.plays.at(-1);
const more = [1, 2].map((i) => ({ ...goal, eventId: goal.eventId + i }));

const { game, feed } = normalizeGame({
	id: String(fixture.id),
	status: "final",
	home_team: "Vancouver Canucks",
	away_team: "Washington Capitals",
	play_by_play: JSON.stringify({
		...fixture,
		plays: [...fixture.plays, ...more],
	}),
});
const gameDetail = normalizeDetail(game, feed, []);
const goals = gameDetail.trajectory.flatMap((play, i) =>
	play.event_type === "GOAL" ? [i] : [],
);
assert.equal(goals.length, 3);

/** The "Previous goal" and "Next goal" tags while a play is selected. */
function goalButtons(activeIndex) {
	const page = renderToStaticMarkup(
		h(
			ThemeProvider,
			null,
			h(WinProbabilityChart, {
				view: "timeline",
				gameDetail,
				selectedGame: game,
				activeIndex,
				clickedIndex: activeIndex,
				isGameLive: false,
				onHoverPlay() {},
				onSelectPlay() {},
			}),
		),
	);
	return ["Previous goal", "Next goal"].map(
		(name) =>
			page.match(new RegExp(`<button[^>]*aria-label="${name}"[^>]*>`))[0],
	);
}
const classes = (tag) => tag.match(/class="([^"]*)"/)[1].split(" ");

test("a flat outline button has one focus mark, no shadow and no fade", () => {
	const own = classes(
		renderToStaticMarkup(h(Button, { variant: "flat-outline" })),
	);
	// Tailwind's outline-none hides a width on its own, so the style is needed too.
	for (const name of [
		"border",
		"bg-transparent",
		"focus-visible:outline-2",
		"focus-visible:outline-solid",
		"focus-visible:outline-ring",
		"focus-visible:ring-0",
		"aria-disabled:hover:bg-transparent",
	])
		assert.ok(own.includes(name), `${name} is missing`);
	for (const name of [
		"shadow-xs",
		"transition-all",
		"focus-visible:ring-[3px]",
		"focus-visible:border-ring",
	])
		assert.ok(!own.includes(name), `${name} is still there`);
});

test("the goal buttons are flat outline Buttons with 44px targets", () => {
	for (const tag of goalButtons(goals[1])) {
		assert.match(tag, /data-variant="flat-outline"/);
		assert.match(tag, /type="button"/);
		assert.match(tag, /aria-disabled="false"/);
		const own = classes(tag);
		for (const name of ["size-11", "min-w-11", "w-auto", "@lg:w-11"])
			assert.ok(own.includes(name), `${name} is missing`);
		assert.ok(!own.includes("size-10"), "the Button's own size is still there");
	}
});

test("a goal button at the end of the goals stays focusable", () => {
	const [first] = goalButtons(goals[0]);
	const [, last] = goalButtons(goals.at(-1));
	for (const tag of [first, last]) {
		assert.match(tag, /aria-disabled="true"/);
		assert.doesNotMatch(tag, /\sdisabled(=|\s|>)|tabindex/i);
	}
});
