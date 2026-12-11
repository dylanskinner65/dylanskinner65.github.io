import { ArrowLeft, ArrowRight } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ItemGroup, ItemSeparator } from "@/components/ui/item";
import { MarkdownText } from "@/registry/markdown-text";

export interface RowEntry {
	key: string;
	to: string;
	title: string;
	description: string;
	/** Already formatted, e.g. "Jul 28, 2026". Shown right-aligned in mono. */
	date: string;
	/** Short context in sentence case: venue, or "Project". */
	meta?: ReactNode;
	/** A measured outcome; rendered as a result tag. */
	result?: string;
	id?: string;
}

/**
 * The house list format (DESIGN.md "Rows"): a serif title, the date on the
 * right in mono, one line of description, then optional context and a result
 * tag. Used for posts, projects, talks and search results.
 */
export function RowList({ entries }: { entries: RowEntry[] }) {
	return (
		<ItemGroup>
			{entries.map((e, i) => (
				<Fragment key={e.key}>
					{i > 0 && <ItemSeparator />}
					<RouterLink
						to={e.to}
						id={e.id}
						className="group block rounded-md px-2 py-5 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:px-4"
					>
						<div className="flex items-baseline justify-between gap-4">
							<h2 className="font-serif text-xl italic leading-snug group-hover:text-primary sm:text-2xl">
								<MarkdownText content={e.title} />
							</h2>
							<time className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
								{e.date}
							</time>
						</div>
						<p className="mt-1.5 max-w-[64ch] text-base leading-relaxed text-muted-foreground">
							<MarkdownText content={e.description} />
						</p>
						{(e.meta || e.result) && (
							<div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
								{e.result && <Badge variant="result">{e.result}</Badge>}
								{e.meta && <span>{e.meta}</span>}
							</div>
						)}
					</RouterLink>
				</Fragment>
			))}
		</ItemGroup>
	);
}

/** Previous / page n of m / next. */
export function Pager({
	page,
	pages,
	onPage,
}: {
	page: number;
	pages: number;
	onPage: (page: number) => void;
}) {
	if (pages <= 1) return null;
	return (
		<nav
			aria-label="Pagination"
			className="flex items-center justify-between gap-4 border-t pt-6"
		>
			<Button
				variant="outline"
				disabled={page <= 1}
				onClick={() => onPage(page - 1)}
			>
				<ArrowLeft />
				Previous page
			</Button>
			<span className="font-mono text-xs text-muted-foreground tabular-nums">
				{page} / {pages}
			</span>
			<Button
				variant="outline"
				disabled={page >= pages}
				onClick={() => onPage(page + 1)}
			>
				Next page
				<ArrowRight />
			</Button>
		</nav>
	);
}
