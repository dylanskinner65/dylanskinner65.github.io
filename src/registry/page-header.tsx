import type { ReactNode } from "react";
import { Separator } from "@/components/ui/separator";

/**
 * The title block every index page opens with. `eyebrow` is a short
 * sentence-case line under the title ("12 posts"), never an all-caps label.
 */
export function PageHeader({
	eyebrow,
	title,
	children,
}: {
	eyebrow?: string;
	title: ReactNode;
	children?: ReactNode;
}) {
	return (
		<header className="space-y-3">
			<h1 className="font-serif text-5xl italic leading-none tracking-tight sm:text-7xl">
				{title}
			</h1>
			{eyebrow && <p className="text-base text-muted-foreground">{eyebrow}</p>}
			{children}
			<Separator className="mt-6" />
		</header>
	);
}
