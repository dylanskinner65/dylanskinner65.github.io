import { useId } from "react";
import { RowIllustration } from "@/features/articles/components/blog-illustration";
import type { ContentMetadata } from "@/lib/content";
import { fmtDate } from "@/lib/format";
import { RowList } from "@/registry/row-list";

/** One house row at the end of a post (DESIGN.md "Read next"). */
export function ReadNext({
	post,
	reason,
}: {
	post: ContentMetadata;
	reason: string;
}) {
	const heading = useId();
	return (
		<nav aria-labelledby={heading}>
			<h2
				id={heading}
				className="mb-2 font-serif text-base italic text-muted-foreground"
			>
				Read next
			</h2>
			<RowList
				titleAs="h3"
				entries={[
					{
						key: post.slug,
						to: `/blog/${post.slug}`,
						title: post.title,
						description: reason,
						date: fmtDate(post.date),
						illustration: post.illustrated && <RowIllustration post={post} />,
					},
				]}
			/>
		</nav>
	);
}
