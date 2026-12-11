import type { CoordinatePoint } from "@/features/nhl/types";

export const TEAM_COLORS: Record<string, { main: string; secondary: string }> =
	{
		"Anaheim Ducks": { main: "#FF8C00", secondary: "#000000" },
		"Arizona Coyotes": { main: "#8C2633", secondary: "#E2D6B5" },
		"Boston Bruins": { main: "#FFB81C", secondary: "#000000" },
		"Buffalo Sabres": { main: "#00539b", secondary: "#FCB514" },
		"Calgary Flames": { main: "#C8102E", secondary: "#F1BE48" },
		"Carolina Hurricanes": { main: "#CC0000", secondary: "#8E8E90" },
		"Chicago Blackhawks": { main: "#CF0A2C", secondary: "#000000" },
		"Colorado Avalanche": { main: "#6F263D", secondary: "#236192" },
		"Columbus Blue Jackets": { main: "#002654", secondary: "#CE1126" },
		"Dallas Stars": { main: "#006847", secondary: "#8F8F8C" },
		"Detroit Red Wings": { main: "#CE1126", secondary: "#FFFFFF" },
		"Edmonton Oilers": { main: "#FF4C00", secondary: "#041E42" },
		"Florida Panthers": { main: "#C8102E", secondary: "#041E42" },
		"Los Angeles Kings": { main: "#A2AAAD", secondary: "#111111" },
		"Minnesota Wild": { main: "#154734", secondary: "#A6192E" },
		"Montreal Canadiens": { main: "#AF1E2D", secondary: "#192168" },
		"Nashville Predators": { main: "#FFB81C", secondary: "#041E42" },
		"New Jersey Devils": { main: "#CE1126", secondary: "#000000" },
		"New York Islanders": { main: "#00539B", secondary: "#F47D30" },
		"New York Rangers": { main: "#0038A8", secondary: "#CE1126" },
		"Ottawa Senators": { main: "#E31837", secondary: "#C69214" },
		"Philadelphia Flyers": { main: "#F74902", secondary: "#000000" },
		"Pittsburgh Penguins": { main: "#FCB514", secondary: "#000000" },
		"San Jose Sharks": { main: "#006D75", secondary: "#EA7200" },
		"Seattle Kraken": { main: "#35a4b8", secondary: "#001628" },
		"St. Louis Blues": { main: "#002F87", secondary: "#FCB514" },
		"Tampa Bay Lightning": { main: "#002868", secondary: "#FFFFFF" },
		"Toronto Maple Leafs": { main: "#003E7E", secondary: "#FFFFFF" },
		"Vancouver Canucks": { main: "#00205B", secondary: "#00843D" },
		"Vegas Golden Knights": { main: "#B4975A", secondary: "#333F42" },
		"Washington Capitals": { main: "#CF0A2C", secondary: "#041E42" },
		"Winnipeg Jets": { main: "#004C97", secondary: "#041E42" },

		// Abbreviation mappings for robust matching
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
		VGK: { main: "#B4975A", secondary: "#333F42" },
		WSH: { main: "#CF0A2C", secondary: "#041E42" },
		WPG: { main: "#004C97", secondary: "#041E42" },
	};

// Helper to dynamically resolve team color by name or abbreviation
export const getTeamColor = (teamName: string, abbrev: string): string => {
	return TEAM_COLORS[teamName]?.main || TEAM_COLORS[abbrev]?.main || "#3b82f6";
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
export const readableTeamColor = (hex: string, card: string): string => {
	const toward = luminance(card) > 0.5 ? 0 : 255;
	for (let t = 0; t <= 1; t += 0.05) {
		const c = mix(hex, toward, t);
		if (contrast(c, card) >= 4.5) return c;
	}
	return toward === 0 ? "#000000" : "#ffffff";
};

/** CSS variables for a team colour as text in both themes. */
export const teamInkVars = (hex: string): Record<string, string> => ({
	"--team-ink": readableTeamColor(hex, "#ffffff"),
	"--team-ink-dark": readableTeamColor(hex, "#141821"),
});

/**
 * Determine scoring team's color for goal marker on the timeline chart
 */
export const getGoalScorerColor = (
	idx: number,
	coords: CoordinatePoint[],
	homeColor: string,
	awayColor: string,
): string => {
	if (idx === 0) {
		const curr = coords[0].pt;
		if (curr.home_score > 0) return homeColor;
		if (curr.away_score > 0) return awayColor;
		return "#3b82f6";
	}
	const curr = coords[idx].pt;
	const prev = coords[idx - 1].pt;
	if (curr.home_score > prev.home_score) return homeColor;
	if (curr.away_score > prev.away_score) return awayColor;
	return curr.home_win_prob >= 0.5 ? homeColor : awayColor;
};
