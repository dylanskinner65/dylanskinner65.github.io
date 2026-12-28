import { useSearchParams } from "react-router-dom";
import { RowIllustration } from "@/features/articles/components/blog-illustration";
import { TopicLabel } from "@/features/latent/components/topic-label";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { blogPages } from "@/lib/content";
import { fmtDate } from "@/lib/format";
import { PageHeader } from "@/registry/page-header";
import { Pager, RowList } from "@/registry/row-list";

export function Blog() {
	useDocumentMeta({
		title: "Blog | Dylan Skinner",
		description:
			"Technical writing on agentic AI systems, machine learning, and 4D topology from Dylan Skinner.",
	});

	const [params] = useSearchParams();
	const page = blogPages.pageNumber(params.get("page"));

	return (
		<div className="@container/rows space-y-10">
			<PageHeader eyebrow={`${blogPages.total} posts`} title="My Blog." />
			<RowList
				entries={blogPages.items(page).map((post) => ({
					key: post.slug,
					id: post.slug,
					to: `/blog/${post.slug}`,
					title: post.title,
					description: post.description,
					date: fmtDate(post.date),
					topic: post.topic && <TopicLabel topic={post.topic} />,
					illustration: post.illustrated && <RowIllustration post={post} />,
				}))}
			/>
			<Pager page={page} pages={blogPages.pages} />
		</div>
	);
}
