import { type ReactNode, useId } from "react";
import { pencil } from "@/registry/visualization/colors";

/** One unit per foot. Children use center ice as (0, 0). */
export function HockeyRink({
	label,
	end,
	children,
}: {
	label: string;
	end?: "away" | "home";
	children: ReactNode;
}) {
	const clip = useId();
	const boards = <rect x="-100" y="-42.5" width="200" height="85" rx="28" />;
	return (
		<svg
			role="img"
			aria-label={label}
			viewBox={
				end ? `${end === "home" ? 10 : -101} -43.5 91 87` : "-101 -43.5 202 87"
			}
			overflow={end ? "hidden" : "visible"}
			// biome-ignore lint/plugin/no-custom-chart-colours: 3% of the blue-green cools the ice surface; it isn't a data series.
			className="block w-full [--ice:color-mix(in_srgb,var(--card),var(--chart-6)_3%)] dark:[--ice:color-mix(in_srgb,var(--card),var(--primary)_8%)] [--blue:color-mix(in_srgb,var(--ice),var(--primary)_48%)] [--red:color-mix(in_srgb,var(--ice),var(--destructive)_52%)] dark:[--red:color-mix(in_srgb,var(--ice),var(--destructive)_66%)]"
		>
			<title>{label}</title>
			<defs>
				<clipPath id={clip}>{boards}</clipPath>
			</defs>
			<g
				clipPath={`url(#${clip})`}
				fill="none"
				stroke="var(--red)"
				strokeWidth=".4"
			>
				<g fill="var(--ice)" stroke="none">
					{boards}
				</g>
				<path d="M0 -43V43" strokeWidth="1" />
				<circle r="15" stroke="var(--blue)" strokeWidth=".55" />
				<circle r="1" fill="var(--blue)" stroke="none" />
				{[-1, 1].map((end) => (
					<g key={end} transform={`scale(${end} 1)`}>
						<path d="M25 -43V43" stroke="var(--blue)" strokeWidth="1" />
						<path d="M89 -43V43" strokeWidth=".4" />
						<path
							d="M89 -4H84.53A6 6 0 0 0 84.53 4H89Z"
							fill="var(--blue)"
							fillOpacity=".55"
						/>
						<path d="M89 -3H91Q94 0 91 3H89Z" strokeWidth=".55" />
						{[-1, 1].map((side) => (
							<g key={side} transform={`scale(1 ${side})`}>
								<path d="M89 11L100 14" />
								<circle cx="69" cy="22" r="15" />
								<circle cx="69" cy="22" r="1" fill="var(--red)" stroke="none" />
								<circle cx="20" cy="22" r="1" fill="var(--red)" stroke="none" />
								<path d="M64 21H67V18M64 23H67V26M74 21H71V18M74 23H71V26M66.125 7V5M71.875 7V5M66.125 37V39M71.875 37V39" />
							</g>
						))}
					</g>
				))}
			</g>
			<g stroke={pencil} opacity=".7" strokeWidth=".55" fill="none">
				{boards}
			</g>
			{children}
		</svg>
	);
}
