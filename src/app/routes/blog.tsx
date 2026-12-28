import { useSearchParams } from "react-router-dom";
import { BlogIllustration } from "@/features/articles/components/blog-illustration";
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
					illustration: post.illustrated && (
						<BlogIllustration
							slug={post.slug}
							topic={post.topic?.index}
							className="w-14 sm:w-16 lg:w-18 group-hover:[--illustration-paper:color-mix(in_srgb,var(--muted)_60%,var(--background))]"
						/>
					),
				}))}
			/>
			<Pager page={page} pages={blogPages.pages} />
		</div>
	);
}
