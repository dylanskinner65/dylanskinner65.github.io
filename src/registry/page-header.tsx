import type { ReactNode } from "react";
import { Separator } from "@/components/ui/separator";

/** The title block every index page opens with. */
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
			{eyebrow && (
				<p className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary">
					{eyebrow}
				</p>
			)}
			<h1 className="font-serif text-5xl italic leading-none tracking-tight sm:text-7xl">
				{title}
			</h1>
			{children}
			<Separator className="mt-6" />
		</header>
	);
}
