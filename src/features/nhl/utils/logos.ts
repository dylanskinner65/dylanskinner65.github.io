import type { Team } from "@/features/nhl/types";

const base = "https://assets.nhle.com/logos/nhl/svg/";
const themedSvg = /^([^?#]+)_(light|dark)\.svg(?=[?#]|$)/;
type Theme = "light" | "dark";
type Logos = Partial<Pick<Team, "logo" | "darkLogo">>;

export function teamLogoUrl(abbrev: string, theme: Theme, feed?: Logos) {
	const preferred = (theme === "dark" ? feed?.darkLogo : feed?.logo)?.trim();
	const other = theme === "dark" ? feed?.logo : feed?.darkLogo;
	const source = preferred || other?.trim();

	// Keep alternate NHL artwork (e.g. WSH_secondary) when only one theme is supplied.
	if (source?.startsWith(base) && themedSvg.test(source)) {
		return source.replace(themedSvg, `$1_${theme}.svg`);
	}
	return preferred || `${base}${abbrev}_${theme}.svg`;
}

export function teamLogoSources(
	team: Pick<Team, "abbrev"> & Logos,
	theme: Theme,
) {
	const source = teamLogoUrl(team.abbrev, theme, team);
	const standard = teamLogoUrl(team.abbrev, theme);
	return source === standard ? [source] : [source, standard];
}
