import { Navigate, useParams } from "react-router-dom";
import { MarkdownPage } from "@/features/articles/components/markdown-page";
import { useContentBody } from "@/hooks/use-content-body";
import { blogPages, getPostBySlug } from "@/lib/content";
import { pageSearch } from "@/lib/pagination";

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
			backLink={`/blog${pageSearch(blogPages.pageOf(post.slug))}#${post.slug}`}
			content={content}
			contentError={error}
			onRetryContent={retry}
			fallbackExcerpt="Technical exploration."
		/>
	);
}
