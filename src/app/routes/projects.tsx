import { useSearchParams } from "react-router-dom";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { projectPages } from "@/lib/content";
import { PageHeader } from "@/registry/page-header";
import { Pager, RowList } from "@/registry/row-list";

export function Projects() {
	useDocumentMeta({
		title: "Projects | Dylan Skinner",
		description:
			"A collection of Dylan Skinner's projects spanning agentic AI, machine learning, and 4D topology research.",
	});

	const [params] = useSearchParams();
	const page = projectPages.pageNumber(params.get("page"));

	return (
		<div className="@container/rows space-y-10">
			<PageHeader
				eyebrow={`${projectPages.total} projects`}
				title="Projects."
			/>

			<RowList
				entries={projectPages.items(page).map((p) => ({
					key: p.slug,
					id: p.slug,
					to: `/projects/${p.slug}`,
					title: p.title,
					description: p.summary ?? p.description,
					date: p.date.slice(0, 4),
					meta: p.category,
					result: p.result,
				}))}
			/>

			<Pager page={page} pages={projectPages.pages} />
		</div>
	);
}
