import { Navigate, useParams } from "react-router-dom";
import { MarkdownPage } from "@/features/articles/components/markdown-page";
import { useContentBody } from "@/hooks/use-content-body";
import { getTalkBySlug } from "@/lib/content";

export function Talk() {
	const { slug } = useParams();
	const talk = slug ? getTalkBySlug(slug) : undefined;
	const { content, error, retry } = useContentBody("talk", slug);

	if (!talk) {
		return <Navigate to="/talks" replace />;
	}

	return (
		<MarkdownPage
			item={talk}
			backLink={`/talks#${talk.slug}`}
			backLabel="Back to Talks"
			content={content}
			contentError={error}
			onRetryContent={retry}
			fallbackExcerpt="A talk."
		/>
	);
}
