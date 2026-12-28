import { ArrowLeft, ArrowRight } from "lucide-react";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import {
	Link as RouterLink,
	useLocation,
	useNavigationType,
} from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { pageSearch } from "@/lib/pagination";
import { cn } from "@/lib/utils";
import { MarkdownText } from "@/registry/markdown-text";

export interface RowEntry {
	key: string;
	to: string;
	title: string;
	description: string;
	/** Already formatted, e.g. "Jul 28, 2026". Below the title on phones. */
	date: string;
	/** What the entry is about, by name, above the title. */
	topic?: ReactNode;
	/** Decorative art beside the title on phones and the full row on desktop. */
	illustration?: ReactNode;
	/** Short context in sentence case: venue, or "Project". */
	meta?: ReactNode;
	/** A measured outcome; rendered as a result tag. */
	result?: string;
	id?: string;
}

/**
 * The house list format (DESIGN.md "Rows") uses an optional topic, a serif
 * title, a mono date, a short description, then optional context and a result
 * tag. Used for posts, projects, talks and search results.
 *
 * The page's outer element needs `@container/rows`, since large text can leave
 * little room on a wide screen. It can't go on the list: WebKit lays out a new
 * container empty at first, so as search results change the page would get
 * shorter for a moment and lose its scroll.
 */
export function RowList({
	entries,
	titleAs: Title = "h2",
}: {
	entries: RowEntry[];
	/** `h3` when the list sits under a heading of its own. */
	titleAs?: "h2" | "h3";
}) {
	const location = useLocation();
	const navigation = useNavigationType();
	const previous = useRef(location);
	const firstRow = useRef<HTMLAnchorElement>(null);

	useLayoutEffect(() => {
		const changedPage = previous.current.search !== location.search;
		previous.current = location;
		// Search results have no row anchors. Keep focus in the search field.
		if (!firstRow.current?.id) return;
		// A URL fragment would also jump back to this row on later Back visits.
		if (navigation === "PUSH" && location.state?.returnRow) {
			const row = document.getElementById(location.state.returnRow);
			row?.focus({ preventScroll: true });
			row?.scrollIntoView({ block: "center" });
		} else if (navigation === "PUSH" && changedPage) {
			// After paging, keyboard navigation should continue at the new rows.
			firstRow.current.focus({ preventScroll: true });
		}
	}, [navigation, location]);

	return (
		// biome-ignore lint/a11y/noRedundantRoles: Preserve list announcements in Safari when bullets are hidden.
		<ul role="list" className="divide-y">
			{entries.map((e, i) => (
				<li key={e.key}>
					<RouterLink
						ref={i === 0 ? firstRow : undefined}
						to={e.to}
						id={e.id}
						className={cn(
							"group -mx-2 rounded-md px-2 py-4 sm:-mx-4 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:px-4",
							e.illustration
								? "block @3xs/rows:grid @3xs/rows:grid-cols-[minmax(0,1fr)_auto] gap-x-3 sm:gap-x-6"
								: "block",
						)}
					>
						<div className="flex flex-col gap-1 sm:@md/rows:grid sm:@md/rows:grid-cols-[minmax(0,1fr)_auto] sm:@md/rows:items-baseline sm:@md/rows:gap-x-4">
							{e.topic && (
								<div className="sm:@md/rows:col-span-full">{e.topic}</div>
							)}
							<Title className="min-w-0 wrap-break-word font-serif text-xl italic leading-snug group-hover:text-primary sm:text-2xl">
								<MarkdownText content={e.title} />
							</Title>
							<time className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
								{e.date}
							</time>
						</div>
						{e.illustration && (
							<div className="mt-2 self-center @3xs/rows:mt-0 sm:@md/rows:row-span-2">
								{e.illustration}
							</div>
						)}
						<p className="col-span-full mt-1.5 max-w-[64ch] wrap-break-word text-base leading-relaxed text-muted-foreground sm:@md/rows:col-auto">
							<MarkdownText content={e.description} />
						</p>
						{(e.meta || e.result) && (
							<div className="col-span-full mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground sm:@md/rows:col-auto">
								{e.result && (
									<Badge variant="result" className="shrink whitespace-normal">
										{e.result}
									</Badge>
								)}
								{e.meta && <span>{e.meta}</span>}
							</div>
						)}
					</RouterLink>
				</li>
			))}
		</ul>
	);
}

/** Real links support copying a page URL and opening it in a new tab. */
export function Pager({ page, pages }: { page: number; pages: number }) {
	const location = useLocation();
	if (pages <= 1) return null;
	function control(target: number, content: ReactNode) {
		if (target < 1 || target > pages)
			return (
				<Button variant="outline" disabled>
					{content}
				</Button>
			);
		return (
			<Button asChild variant="outline">
				<RouterLink
					to={location.pathname + pageSearch(target, location.search)}
				>
					{content}
				</RouterLink>
			</Button>
		);
	}
	return (
		<nav
			aria-label="Pagination"
			className="flex flex-wrap items-center justify-between gap-2 border-t pt-6"
		>
			{control(
				page - 1,
				<>
					<ArrowLeft />
					Previous<span className="sr-only"> page</span>
				</>,
			)}
			<span
				className="whitespace-nowrap font-mono text-xs text-muted-foreground tabular-nums"
				aria-live="polite"
			>
				{page} / {pages}
			</span>
			{control(
				page + 1,
				<>
					Next<span className="sr-only"> page</span>
					<ArrowRight />
				</>,
			)}
		</nav>
	);
}
