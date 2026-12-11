import { useState } from "react";
import { fmtDate } from "@/lib/format";
import { PageHeader } from "@/registry/page-header";
import { Pager, RowList } from "@/registry/row-list";
import { getAllPosts } from "../hooks/useContent";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

const PER_PAGE = 10;

export function Blog() {
	useDocumentMeta({
		title: "Blog | Dylan Skinner",
		description:
			"Technical writing on agentic AI systems, machine learning, and 4D topology from Dylan Skinner.",
	});

	const [page, setPage] = useState(1);
	const posts = [...getAllPosts()].sort(
		(a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
	);
	const pages = Math.ceil(posts.length / PER_PAGE);

	return (
		<div className="space-y-10">
			<PageHeader eyebrow={`${posts.length} posts`} title="My Blog." />
			<RowList
				entries={posts
					.slice((page - 1) * PER_PAGE, page * PER_PAGE)
					.map((post) => ({
						key: post.slug,
						to: `/blog/${post.slug}`,
						title: post.title,
						description: post.description,
						date: fmtDate(post.date),
					}))}
			/>
			<Pager
				page={page}
				pages={pages}
				onPage={(p) => {
					setPage(p);
					window.scrollTo({ top: 0, behavior: "smooth" });
				}}
			/>
		</div>
	);
}
