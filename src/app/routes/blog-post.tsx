import { Navigate, useParams } from "react-router-dom";
import { MarkdownPage } from "@/features/articles/components/markdown-page";
import { ReadNext } from "@/features/articles/components/read-next";
import { findReadNext } from "@/features/articles/read-next";
import { useContentBody } from "@/hooks/use-content-body";
import { blogPages, getAllPosts, getPostBySlug } from "@/lib/content";
import { pageSearch } from "@/lib/pagination";

export function BlogPost() {
	const { slug } = useParams();
	const post = slug ? getPostBySlug(slug) : undefined;
	const { content, error, retry } = useContentBody("blog", slug);

	if (!post) {
		return <Navigate to="/blog" replace />;
	}

	const next = findReadNext(post.slug, getAllPosts());

	return (
		<MarkdownPage
			item={post}
			backLink={`/blog${pageSearch(blogPages.pageOf(post.slug))}`}
			content={content}
			contentError={error}
			onRetryContent={retry}
			fallbackExcerpt="Technical exploration."
			readNext={next && <ReadNext {...next} />}
		/>
	);
}
