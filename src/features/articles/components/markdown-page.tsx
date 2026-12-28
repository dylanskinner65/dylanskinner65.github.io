import { AlertCircle } from "lucide-react";
import { type ReactNode, useLayoutEffect } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BlogPostLayout } from "@/features/articles/components/article-layout";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import type { ContentMetadata } from "@/lib/content";
import { contentReady, contentRetried } from "@/lib/reading-position";
import { Prose } from "@/registry/prose";

interface MarkdownPageProps {
	item: ContentMetadata;
	/** Markdown body, or null while it is still being fetched. */
	content: string | null;
	/** True when the lazy body fetch failed; renders an error state instead. */
	contentError?: boolean;
	onRetryContent?: () => void;
	fallbackExcerpt: string;
	backLink?: string;
	backLabel?: string;
	beforeArticle?: ReactNode;
	readNext?: ReactNode;
}

export function MarkdownPage({
	item,
	content,
	contentError = false,
	onRetryContent,
	fallbackExcerpt,
	backLink,
	backLabel,
	beforeArticle,
	readNext,
}: MarkdownPageProps) {
	useDocumentMeta({
		title: `${item.title} | Dylan Skinner`,
		description: item.description || fallbackExcerpt,
		type: "article",
	});

	// Back, and a link to a section, wait for the text. Until it arrives,
	// data-awaiting-text marks what is shown in its place.
	useLayoutEffect(() => {
		if (content !== null) contentReady();
	}, [content]);

	return (
		<BlogPostLayout
			title={item.title}
			date={item.date}
			category={item.category}
			excerpt={item.description || fallbackExcerpt}
			quote={item.quote}
			quoteAuthor={item.quoteAuthor}
			backLink={backLink}
			returnRow={item.slug}
			backLabel={backLabel}
			readNext={readNext}
		>
			{(beforeArticle || contentError) && (
				<div className="mx-auto max-w-[64ch] space-y-8">
					{beforeArticle}
					{contentError && (
						<Alert
							variant="destructive"
							className="not-prose"
							data-awaiting-text
						>
							<AlertCircle />
							<AlertTitle>This article failed to load.</AlertTitle>
							<AlertDescription>
								Check your connection and try again.
								<Button
									variant="outline"
									size="sm"
									onClick={() => {
										contentRetried();
										onRetryContent?.();
									}}
									className="mt-2"
								>
									Try again
								</Button>
							</AlertDescription>
						</Alert>
					)}
				</div>
			)}
			{content !== null ? (
				<Prose content={content} />
			) : !contentError ? (
				// Keep the article footer below the fold while the Markdown loads.
				<div
					className="mx-auto min-h-screen max-w-[64ch] space-y-4"
					data-awaiting-text
				>
					<span role="status" className="sr-only">
						Loading article…
					</span>
					<Skeleton className="h-4" />
					<Skeleton className="h-4 w-5/6" />
					<Skeleton className="h-4 w-2/3" />
				</div>
			) : null}
		</BlogPostLayout>
	);
}
