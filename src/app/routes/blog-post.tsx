import { Navigate, useParams } from "react-router-dom";
import { MarkdownPage } from "@/features/articles/components/markdown-page";
import { useContentBody } from "@/hooks/use-content-body";
import { getPostBySlug } from "@/lib/content";

export function BlogPost() {
	const { slug } = useParams();
	const post = slug ? getPostBySlug(slug) : undefined;
	const { content, error, retry } = useContentBody("blog", slug);

	if (!post) {
		return <Navigate to="/blog" replace />;
	}

	return (
		<MarkdownPage
			item={post}
			content={content}
			contentError={error}
			onRetryContent={retry}
			fallbackExcerpt="Technical exploration."
		/>
	);
}
