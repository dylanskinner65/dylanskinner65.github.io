import { useTheme } from "@/components/theme-provider";
import type { Team } from "@/features/nhl/types";
import { cn } from "@/lib/utils";

export function TeamLogo({
	team,
	className,
}: {
	team: Team;
	className: string;
}) {
	const { resolvedTheme } = useTheme();
	const dark = resolvedTheme === "dark";
	const src = dark && team.darkLogo ? team.darkLogo : team.logo;
	return (
		<img
			key={src}
			alt=""
			src={src}
			className={cn(
				"shrink-0 object-contain",
				dark && !team.darkLogo && "rounded-md bg-foreground",
				className,
			)}
			onError={(event) => {
				const img = event.currentTarget;
				const fallback = `https://assets.nhle.com/logos/nhl/svg/${team.abbrev}.svg`;
				if (img.src === fallback) {
					img.style.visibility = "hidden";
					return;
				}
				if (dark) img.classList.add("rounded-md", "bg-foreground");
				img.src = fallback;
			}}
		/>
	);
}
