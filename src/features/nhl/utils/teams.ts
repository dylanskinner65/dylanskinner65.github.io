import type { Game, Team } from "@/features/nhl/types";

const TEAM_COLORS: Record<string, { main: string; secondary: string }> = {
	ANA: { main: "#FF8C00", secondary: "#000000" },
	ARI: { main: "#8C2633", secondary: "#E2D6B5" },
	BOS: { main: "#FFB81C", secondary: "#000000" },
	BUF: { main: "#00539b", secondary: "#FCB514" },
	CGY: { main: "#C8102E", secondary: "#F1BE48" },
	CAR: { main: "#CC0000", secondary: "#8E8E90" },
	CHI: { main: "#CF0A2C", secondary: "#000000" },
	COL: { main: "#6F263D", secondary: "#236192" },
	CBJ: { main: "#002654", secondary: "#CE1126" },
	DAL: { main: "#006847", secondary: "#8F8F8C" },
	DET: { main: "#CE1126", secondary: "#FFFFFF" },
	EDM: { main: "#FF4C00", secondary: "#041E42" },
	FLA: { main: "#C8102E", secondary: "#041E42" },
	LAK: { main: "#A2AAAD", secondary: "#111111" },
	MIN: { main: "#154734", secondary: "#A6192E" },
	MTL: { main: "#AF1E2D", secondary: "#192168" },
	NSH: { main: "#FFB81C", secondary: "#041E42" },
	NJD: { main: "#CE1126", secondary: "#000000" },
	NYI: { main: "#00539B", secondary: "#F47D30" },
	NYR: { main: "#0038A8", secondary: "#CE1126" },
	OTT: { main: "#E31837", secondary: "#C69214" },
	PHI: { main: "#F74902", secondary: "#000000" },
	PIT: { main: "#FCB514", secondary: "#000000" },
	SJS: { main: "#006D75", secondary: "#EA7200" },
	SEA: { main: "#35a4b8", secondary: "#001628" },
	STL: { main: "#002F87", secondary: "#FCB514" },
	TBL: { main: "#002868", secondary: "#FFFFFF" },
	TOR: { main: "#003E7E", secondary: "#FFFFFF" },
	VAN: { main: "#00205B", secondary: "#00843D" },
	UTA: { main: "#69B3E7", secondary: "#010101" },
	VGK: { main: "#B4975A", secondary: "#333F42" },
	WSH: { main: "#CF0A2C", secondary: "#041E42" },
	WPG: { main: "#004C97", secondary: "#041E42" },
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
	const left = away ? ink(away.main) : theme === "dark" ? "#8fb0ff" : "#3a5bd9";
	const right = home
		? ink(home.main)
		: theme === "dark"
			? "#e8e6df"
			: "#15181f";
	if (!similar(left, right)) return { away: left, home: right };
	if (home) {
		const alternate = ink(home.secondary);
		if (!similar(left, alternate)) return { away: left, home: alternate };
	}
	if (away) {
		const alternate = ink(away.secondary);
		if (!similar(alternate, right)) return { away: alternate, home: right };
	}
	return { away: "var(--primary)", home: "var(--foreground)" };
}
