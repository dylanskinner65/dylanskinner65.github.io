import { ArrowLeft, ArrowRight } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemSeparator,
	ItemTitle,
} from "@/components/ui/item";
import { MarkdownText } from "./markdown-text";

export interface RowEntry {
	key: string;
	to: string;
	title: string;
	description: string;
	/** Small mono line above the title (date, type, venue). */
	meta: ReactNode;
	id?: string;
}

/** The house list format (DESIGN.md "Rows"): posts, talks and search results, one linked row each. */
export function RowList({ entries }: { entries: RowEntry[] }) {
	return (
		<ItemGroup>
			{entries.map((e, i) => (
				<Fragment key={e.key}>
					{i > 0 && <ItemSeparator />}
					<Item asChild className="group px-2 py-6 sm:px-4">
						<RouterLink to={e.to} id={e.id}>
							<ItemContent className="gap-2">
								<ItemDescription className="font-mono text-[11px] uppercase tracking-wider">
									{e.meta}
								</ItemDescription>
								<ItemTitle className="font-serif text-2xl font-normal italic leading-tight group-hover:text-primary sm:text-3xl">
									<MarkdownText content={e.title} />
								</ItemTitle>
								<ItemDescription className="text-base">
									<MarkdownText content={e.description} />
								</ItemDescription>
							</ItemContent>
							<ItemActions className="hidden sm:flex">
								<ArrowRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
							</ItemActions>
						</RouterLink>
					</Item>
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
			<span className="font-mono text-xs text-muted-foreground">
				{String(page).padStart(2, "0")} / {String(pages).padStart(2, "0")}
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
