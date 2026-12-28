import { SearchIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigationType, useSearchParams } from "react-router-dom";
import { useSiteSearch } from "@/app/use-site-search";
import { Button } from "@/components/ui/button";
import {
	Empty,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@/components/ui/empty";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { fmtDate } from "@/lib/format";
import { PageHeader } from "@/registry/page-header";
import { RowList } from "@/registry/row-list";

const KIND = { blog: "Post", talks: "Talk", projects: "Project" } as const;

// Keep typing synchronous even when the router commits a transition later.
function useSearchField() {
	const [params, setParams] = useSearchParams();
	const urlQuery = params.get("q") ?? "";
	const navigation = useNavigationType();
	const [query, setQuery] = useState(urlQuery);
	// Only edits in this field replace history. Back, Forward and palette
	// searches are separate navigations and should restore the URL's value.
	useEffect(() => {
		if (navigation !== "REPLACE") setQuery(urlQuery);
	}, [navigation, urlQuery]);

	const flush = useCallback(() => {
		if (query === urlQuery) return;
		const next = new URLSearchParams(params);
		if (query) next.set("q", query);
		else next.delete("q");
		setParams(next, { replace: true });
	}, [query, urlQuery, params, setParams]);
	useEffect(() => {
		if (query === urlQuery) return;
		const timer = window.setTimeout(flush, 150);
		return () => window.clearTimeout(timer);
	}, [flush, query, urlQuery]);
	return { query, change: setQuery, flush };
}

function Message({ title, busy }: { title: string; busy: boolean }) {
	return (
		<Empty className="border">
			<EmptyHeader>
				<EmptyMedia variant="icon">
					{busy ? <Spinner /> : <SearchIcon />}
				</EmptyMedia>
				<EmptyTitle>{title}</EmptyTitle>
			</EmptyHeader>
		</Empty>
	);
}

export function Search() {
	useDocumentMeta({
		title: "Search | Dylan Skinner",
		description: "Search Dylan Skinner's posts, projects, and talks.",
	});

	const { query, change, flush } = useSearchField();
	const { groups, count, busy, status, suggestions } = useSiteSearch(query);
	const statusRef = useRef<HTMLDivElement>(null);

	return (
		<div className="@container/rows space-y-6">
			<PageHeader title="Search">
				<InputGroup className="mt-6 h-12 max-w-2xl">
					<InputGroupAddon>
						<SearchIcon />
					</InputGroupAddon>
					<InputGroupInput
						type="search"
						value={query}
						onChange={(e) => change(e.target.value)}
						onBlur={flush}
						placeholder="Search posts, projects, and talks…"
						aria-label="Search"
						className="text-base"
					/>
				</InputGroup>
			</PageHeader>

			<div
				ref={statusRef}
				role="status"
				tabIndex={-1}
				className={count ? "text-sm text-muted-foreground" : undefined}
			>
				{count ? (
					status
				) : (
					<Message
						busy={busy}
						title={
							status || "Enter a term to search posts, projects, and talks."
						}
					/>
				)}
			</div>
			{suggestions.length > 0 && (
				<nav aria-label="Suggested searches" className="space-y-3">
					<h2 className="text-sm font-medium text-muted-foreground">
						Try one of these instead
					</h2>
					<ul className="flex flex-wrap gap-2">
						{suggestions.map((suggestion) => (
							<li key={suggestion}>
								<Button asChild variant="outline" size="lg">
									<Link
										to={`/search?q=${encodeURIComponent(suggestion)}`}
										// The link disappears with the empty state, so hand
										// focus to the results that replace it.
										onClick={() => statusRef.current?.focus()}
									>
										{suggestion}
									</Link>
								</Button>
							</li>
						))}
					</ul>
				</nav>
			)}
			{groups.map(({ label, hits }) => (
				<section key={label} aria-label={label} className="space-y-2">
					<h2 className="text-sm font-medium text-muted-foreground">{label}</h2>
					<RowList
						entries={hits.map((item) => ({
							key: item.href,
							to: item.href,
							title: item.title,
							description: item.description,
							date: fmtDate(item.date),
							meta: KIND[item.kind],
						}))}
					/>
				</section>
			))}
		</div>
	);
}
