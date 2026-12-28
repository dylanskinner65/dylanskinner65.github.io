import { useDocumentMeta } from "@/hooks/use-document-meta";
import { getAllTalks } from "@/lib/content";
import { fmtDate } from "@/lib/format";
import { PageHeader } from "@/registry/page-header";
import { RowList } from "@/registry/row-list";

export function Talks() {
	useDocumentMeta({
		title: "Talks | Dylan Skinner",
		description:
			"Talks by Dylan Skinner on agentic AI systems, machine learning, and MLOps.",
	});

	const talks = [...getAllTalks()].sort(
		(a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
	);

	return (
		<div className="@container/rows space-y-10">
			<PageHeader eyebrow={`${talks.length} talks`} title="Talks." />
			<RowList
				entries={talks.map((talk) => ({
					key: talk.slug,
					id: talk.slug,
					to: `/talks/${talk.slug}`,
					title: talk.title,
					description: talk.description,
					date: fmtDate(talk.date, { month: "short", year: "numeric" }),
					meta: talk.venue,
				}))}
			/>
		</div>
	);
}
