import { ContentList } from "../components/ContentList";
import { PageHeader } from "../components/PageHeader";
import { getAllTalks } from "../hooks/useContent";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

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
		<div className="space-y-10">
			<PageHeader eyebrow={`${talks.length} talks`} title="Talks." />
			<ContentList
				entries={talks.map((talk) => ({
					key: talk.slug,
					to: `/talks/${talk.slug}`,
					title: talk.title,
					description: talk.description,
					meta: talk.venue ? `${talk.date} · ${talk.venue}` : talk.date,
				}))}
			/>
		</div>
	);
}
