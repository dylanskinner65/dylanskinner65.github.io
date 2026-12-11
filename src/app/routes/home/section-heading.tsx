import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function SectionHeading({
	children,
	to,
	more,
}: {
	children: ReactNode;
	to?: string;
	more?: string;
}) {
	return (
		<div className="mb-6 flex items-baseline justify-between border-b pb-3">
			<h2 className="font-serif text-3xl italic tracking-tight sm:text-4xl">
				{children}
			</h2>
			{to && (
				<Button asChild variant="muted-link" size="sm" className="h-auto p-0">
					<RouterLink to={to}>
						{more ?? "all"}
						<ArrowRight />
					</RouterLink>
				</Button>
			)}
		</div>
	);
}
