import { useState } from "react";
import { useTheme } from "@/components/theme-provider";
import type { Team } from "@/features/nhl/types";
import { teamLogoSources } from "@/features/nhl/utils/logos";
import { cn } from "@/lib/utils";

interface TeamLogoProps {
	team: Team;
	className: string;
}

export function TeamLogo({ team, className }: TeamLogoProps) {
	const { resolvedTheme } = useTheme();
	const sources = teamLogoSources(team, resolvedTheme);
	return (
		<LogoImage
			key={sources.join("\n")}
			team={team}
			className={className}
			sources={sources}
		/>
	);
}

function LogoImage({
	team,
	className,
	sources,
}: TeamLogoProps & { sources: string[] }) {
	const [index, setIndex] = useState(0);
	const src = sources[index];
	const label = team.name || team.abbrev;
	if (!src) {
		return (
			<span
				role="img"
				aria-label={label}
				className={cn(
					"inline-grid shrink-0 place-items-center font-mono text-xs font-semibold text-foreground",
					className,
				)}
			>
				{team.abbrev}
			</span>
		);
	}
	return (
		<img
			key={src}
			alt={label}
			src={src}
			className={cn("shrink-0 object-contain", className)}
			onError={() => setIndex(index + 1)}
		/>
	);
}
