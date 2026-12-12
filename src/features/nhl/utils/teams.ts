import type { Game, Team } from "@/features/nhl/types";

// Dark shades preserve team hues that would wash out when mixed with white.
const TEAM_COLORS: Record<
	string,
	{ main: string; dark?: string; secondary: string }
> = {
	ANA: { main: "#FF8C00", secondary: "#000000" },
	ARI: { dark: "#f8929e", main: "#8C2633", secondary: "#E2D6B5" },
	BOS: { main: "#FFB81C", secondary: "#000000" },
	BUF: { dark: "#67baff", main: "#00539b", secondary: "#FCB514" },
	CGY: { dark: "#ff8596", main: "#C8102E", secondary: "#F1BE48" },
	CAR: { dark: "#ff8282", main: "#CC0000", secondary: "#8E8E90" },
	CHI: { dark: "#ff8095", main: "#CF0A2C", secondary: "#000000" },
	COL: { dark: "#fa8eac", main: "#6F263D", secondary: "#236192" },
	CBJ: { dark: "#84afff", main: "#002654", secondary: "#CE1126" },
	DAL: { dark: "#54d7a3", main: "#006847", secondary: "#8F8F8C" },
	DET: { dark: "#ff8290", main: "#CE1126", secondary: "#FFFFFF" },
	EDM: { dark: "#ff935c", main: "#FF4C00", secondary: "#041E42" },
	FLA: { dark: "#ff8596", main: "#C8102E", secondary: "#041E42" },
	LAK: { main: "#A2AAAD", secondary: "#111111" },
	MIN: { dark: "#78d5ae", main: "#154734", secondary: "#A6192E" },
	MTL: { dark: "#ff8997", main: "#AF1E2D", secondary: "#192168" },
	NSH: { main: "#FFB81C", secondary: "#041E42" },
	NJD: { dark: "#ff8290", main: "#CE1126", secondary: "#000000" },
	NYI: { dark: "#67baff", main: "#00539B", secondary: "#F47D30" },
	NYR: { dark: "#81aaff", main: "#0038A8", secondary: "#CE1126" },
	OTT: { dark: "#ff829a", main: "#E31837", secondary: "#C69214" },
	PHI: { dark: "#ff915b", main: "#F74902", secondary: "#000000" },
	PIT: { main: "#FCB514", secondary: "#000000" },
	SJS: { dark: "#50cdd6", main: "#006D75", secondary: "#EA7200" },
	SEA: { dark: "#5dcce2", main: "#35a4b8", secondary: "#001628" },
	STL: { dark: "#81aaff", main: "#002F87", secondary: "#FCB514" },
	TBL: { dark: "#80afff", main: "#002868", secondary: "#FFFFFF" },
	TOR: { dark: "#78b6ff", main: "#003E7E", secondary: "#FFFFFF" },
	VAN: { dark: "#77baff", main: "#00205B", secondary: "#00843D" },
	UTA: { main: "#69B3E7", secondary: "#010101" },
	VGK: { main: "#B4975A", secondary: "#333F42" },
	WSH: { dark: "#ff8095", main: "#CF0A2C", secondary: "#041E42" },
	WPG: { dark: "#77baff", main: "#004C97", secondary: "#041E42" },
};

export const TEAM_ABBREVIATIONS: Record<string, string> = {
	"Anaheim Ducks": "ANA",
	"Arizona Coyotes": "ARI",
	"Boston Bruins": "BOS",
	"Buffalo Sabres": "BUF",
	"Calgary Flames": "CGY",
	"Carolina Hurricanes": "CAR",
	"Chicago Blackhawks": "CHI",
	"Colorado Avalanche": "COL",
	"Columbus Blue Jackets": "CBJ",
	"Dallas Stars": "DAL",
	"Detroit Red Wings": "DET",
	"Edmonton Oilers": "EDM",
	"Florida Panthers": "FLA",
	"Los Angeles Kings": "LAK",
	"Minnesota Wild": "MIN",
	"Montreal Canadiens": "MTL",
	"Montréal Canadiens": "MTL",
	"Nashville Predators": "NSH",
	"New Jersey Devils": "NJD",
	"New York Islanders": "NYI",
	"New York Rangers": "NYR",
	"Ottawa Senators": "OTT",
	"Philadelphia Flyers": "PHI",
	"Pittsburgh Penguins": "PIT",
	"San Jose Sharks": "SJS",
	"Seattle Kraken": "SEA",
	"St. Louis Blues": "STL",
	"Tampa Bay Lightning": "TBL",
	"Toronto Maple Leafs": "TOR",
	"Vancouver Canucks": "VAN",
	"Utah Mammoth": "UTA",
	"Utah Hockey Club": "UTA",
	"Vegas Golden Knights": "VGK",
	"Washington Capitals": "WSH",
	"Winnipeg Jets": "WPG",
};

export const getTeamAbbreviation = (teamName: string): string => {
	return TEAM_ABBREVIATIONS[teamName] || teamName.substring(0, 3).toUpperCase();
};

export function teamNickname(team: Team) {
	return (
		team.name.match(
			/(?:Red Wings|Maple Leafs|Golden Knights|Blue Jackets|Hockey Club|\S+)$/,
		)?.[0] ?? team.abbrev
	);
}

const luminance = (hex: string): number => {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
		return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string): number => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
};

const mix = (hex: string, toward: number, t: number): string =>
	`#${[1, 3, 5]
		.map((i) => {
			const v = Number.parseInt(hex.slice(i, i + 2), 16);
			return Math.round(v + (toward - v) * t)
				.toString(16)
				.padStart(2, "0");
		})
		.join("")}`;

/**
 * A team colour that stays readable as text on the given card colour:
 * lightened on dark cards, darkened on light ones, until it reaches 4.5:1.
 */
export const readableTeamColor = (
	hex: string,
	card: string,
	minimum = 4.5,
): string => {
	const toward = luminance(card) > 0.5 ? 0 : 255;
	for (let t = 0; t <= 1; t += 0.05) {
		const c = mix(hex, toward, t);
		if (contrast(c, card) >= minimum) return c;
	}
	return toward === 0 ? "#000000" : "#ffffff";
};

function palette(team: Team) {
	return TEAM_COLORS[team.abbrev] ?? TEAM_COLORS[TEAM_ABBREVIATIONS[team.name]];
}

// Credits appear in separate team tables, so keep the primary kit even
// when the chart needs an alternate colour to distinguish the two sides.
export function creditColors(team: Team, theme: "dark" | "light") {
	const colors = palette(team);
	if (!colors) return { mark: "var(--primary)", ink: "var(--primary)" };
	const dark = theme === "dark";
	const mark = dark ? (colors.dark ?? colors.main) : colors.main;
	return {
		mark,
		ink: readableTeamColor(mark, dark ? "#141821" : "#ffffff", 6),
	};
}

// Check the colours after contrast adjustment. Two different navies, for
// example, may be almost identical once lightened on the dark sheet.
function similar(a: string, b: string) {
	return [1, 3, 5].every(
		(i) =>
			Math.abs(
				Number.parseInt(a.slice(i, i + 2), 16) -
					Number.parseInt(b.slice(i, i + 2), 16),
			) < 85,
	);
}

/** One pair for the scoreboard, chart and stats on both paper and sheet. */
export function matchupColors(game: Game, theme: "dark" | "light") {
	const background = theme === "dark" ? "#141821" : "#f7f6f2";
	const away = palette(game.away);
	const home = palette(game.home);
	// Leave headroom on the tinted selected row and for thin chart strokes.
	const ink = (hex: string) =>
		readableTeamColor(hex, background, theme === "dark" ? 6 : 5.1);
	const main = (colors: (typeof TEAM_COLORS)[string]) =>
		ink(theme === "dark" ? (colors.dark ?? colors.main) : colors.main);
	const left = away ? main(away) : theme === "dark" ? "#8fb0ff" : "#3a5bd9";
	const right = home ? main(home) : theme === "dark" ? "#e8e6df" : "#15181f";
	if (!similar(left, right)) return { away: left, home: right };
	if (home) {
		const alternate = ink(home.secondary);
		if (!similar(left, alternate)) return { away: left, home: alternate };
	}
	if (away) {
		const alternate = ink(away.secondary);
		if (!similar(alternate, right)) return { away: alternate, home: right };
	}
	// If both kits clash, keep one team colour against white on the dark sheet.
	if (theme === "dark") {
		if (!similar(left, "#ffffff")) return { away: left, home: "#ffffff" };
		if (!similar(right, "#ffffff")) return { away: "#ffffff", home: right };
	}
	return { away: "var(--primary)", home: "var(--foreground)" };
}
