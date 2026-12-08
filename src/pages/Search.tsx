import { SearchIcon } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
	Empty,
	EmptyDescription,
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
import { ContentList } from "../components/ContentList";
import { PageHeader } from "../components/PageHeader";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { useSearch } from "../hooks/useSearch";

const ROUTE = { blog: "blog", talk: "talks", project: "projects" } as const;

function Message({
	title,
	busy,
	children,
}: {
	title: string;
	busy?: boolean;
	children?: string;
}) {
	return (
		<Empty className="border">
			<EmptyHeader>
				<EmptyMedia variant="icon">
					{busy ? <Spinner /> : <SearchIcon />}
				</EmptyMedia>
				<EmptyTitle>{title}</EmptyTitle>
				{children && <EmptyDescription>{children}</EmptyDescription>}
			</EmptyHeader>
		</Empty>
	);
}

export function Search() {
	useDocumentMeta({
		title: "Search | Dylan Skinner",
		description: "Search Dylan Skinner's blog posts and projects.",
	});

	const [searchParams, setSearchParams] = useSearchParams();
	const query = searchParams.get("q") || "";
	const { results, ready, failed } = useSearch(query);

	return (
		<div className="space-y-10">
			<PageHeader title="Search Results">
				<InputGroup className="mt-6 h-12 max-w-2xl">
					<InputGroupAddon>
						<SearchIcon />
					</InputGroupAddon>
					<InputGroupInput
						type="search"
						value={query}
						onChange={(e) =>
							setSearchParams(e.target.value ? { q: e.target.value } : {}, {
								replace: true,
							})
						}
						placeholder="Search blog & projects..."
						aria-label="Search"
						className="text-base"
					/>
				</InputGroup>
			</PageHeader>

			{results.length > 0 ? (
				<ContentList
					entries={results.map(({ item }) => ({
						key: `${item.type}-${item.slug}`,
						to: `/${ROUTE[item.type]}/${item.slug}`,
						title: item.title,
						description: item.description,
						meta: `${item.type} · ${item.date}`,
					}))}
				/>
			) : query && failed ? (
				<Message title="Search is unavailable right now.">
					Reload the page to try again.
				</Message>
			) : query && !ready ? (
				<Message title="Searching…" busy />
			) : query ? (
				<Message title={`No results found for "${query}"`} />
			) : (
				<Message title="Enter a search term to find blog posts and projects." />
			)}
		</div>
	);
}
