import assert from "node:assert/strict";
import test from "node:test";
import {
	matchupColors,
	TEAM_ABBREVIATIONS,
} from "../src/features/nhl/utils/teams.ts";

function luminance(hex) {
	const [r, g, b] = hex
		.slice(1)
		.match(/../g)
		.map((channel) => {
			const n = Number.parseInt(channel, 16) / 255;
			return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
		});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const [theme, primary, foreground, surfaces] of [
	["light", "#3a5bd9", "#15181f", ["#f7f6f2", "#ffffff", "#e7ebfb"]],
	["dark", "#8fb0ff", "#e8e6df", ["#0d0f14", "#141821", "#1a2238"]],
]) {
	test(`team colours stay distinct and readable on ${theme} paper, the sheet and selected rows`, () => {
		const teams = new Set([...Object.values(TEAM_ABBREVIATIONS), "???"]);
		const tokens = {
			"var(--primary)": primary,
			"var(--foreground)": foreground,
		};
		for (const away of teams)
			for (const home of teams) {
				if (away === home) continue;
				const pair = matchupColors(
					{ away: { abbrev: away }, home: { abbrev: home } },
					theme,
				);
				if (theme === "dark" && away !== "???" && home !== "???") {
					assert.notEqual(
						pair.away,
						"var(--primary)",
						`${away} vs ${home} lost both team colours`,
					);
				}
				const colors = Object.values(pair).map((ink) => tokens[ink] ?? ink);
				const differences = [1, 3, 5].map((i) =>
					Math.abs(
						Number.parseInt(colors[0].slice(i, i + 2), 16) -
							Number.parseInt(colors[1].slice(i, i + 2), 16),
					),
				);
				assert.ok(
					Math.max(...differences) >= 85,
					`${away} vs ${home}: ${colors}`,
				);
				for (const color of colors)
					for (const surface of surfaces) {
						const [dark, light] = [color, surface]
							.map(luminance)
							.sort((a, b) => a - b);
						assert.ok(
							(light + 0.05) / (dark + 0.05) >= 4.5,
							`${away} vs ${home}: ${color} on ${surface}`,
						);
					}
			}
	});
}

test("dark scoreboard and chart keep Washington red and Vancouver blue in either order", () => {
	const away = { abbrev: "WSH" };
	const home = { abbrev: "VAN" };
	const red = "#ff8095";
	const blue = "#77baff";
	assert.deepEqual(matchupColors({ away, home }, "dark"), {
		away: red,
		home: blue,
	});
	assert.deepEqual(matchupColors({ away: home, home: away }, "dark"), {
		away: blue,
		home: red,
	});
});
