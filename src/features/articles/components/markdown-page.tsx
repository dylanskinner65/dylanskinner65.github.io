import { AlertCircle } from "lucide-react";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BlogPostLayout } from "@/features/articles/components/article-layout";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import type { ContentMetadata } from "@/lib/content";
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
}: MarkdownPageProps) {
	useDocumentMeta({
		title: `${item.title} | Dylan Skinner`,
		description: item.description || fallbackExcerpt,
		type: "article",
	});

	const location = useLocation();
	const containerRef = useRef<HTMLDivElement>(null);

	useLayoutEffect(() => {
		if (!location.hash) {
			window.scrollTo(0, 0);
		}
	}, [location.hash]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: `content` is an intentional extra dependency — the hash target only exists in the DOM once the lazily-fetched markdown body has rendered, so scrolling must be retried when it arrives.
	useLayoutEffect(() => {
		if (location.hash) {
			const id = location.hash.replace("#", "");
			// Interactive figures reserve their own space. A second scroll can
			// interrupt a reader who has already started using the controls.
			const target = document.getElementById(id);
			if (target?.dataset.scroll === "start") {
				target.scrollIntoView({ block: "start", behavior: "instant" });
				return;
			}

			const scrollToElement = () => {
				const element = document.getElementById(id);
				if (element) {
					element.scrollIntoView({ behavior: "smooth", block: "center" });
				}
			};

			// Scroll immediately, then try again after images might have loaded
			scrollToElement();
			const timeoutId = setTimeout(scrollToElement, 500);
			return () => clearTimeout(timeoutId);
		}
	}, [location.hash, content]);

	return (
		<div ref={containerRef}>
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
			>
				{(beforeArticle || contentError) && (
					<div className="mx-auto max-w-[64ch] space-y-8">
						{beforeArticle}
						{contentError && (
							<Alert variant="destructive" className="not-prose">
								<AlertCircle />
								<AlertTitle>This article failed to load.</AlertTitle>
								<AlertDescription>
									Check your connection and try again.
									<Button
										variant="outline"
										size="sm"
										onClick={onRetryContent}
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
					<div className="mx-auto min-h-screen max-w-[64ch] space-y-4">
						<span role="status" className="sr-only">
							Loading article…
						</span>
						<Skeleton className="h-4" />
						<Skeleton className="h-4 w-5/6" />
						<Skeleton className="h-4 w-2/3" />
					</div>
				) : null}
			</BlogPostLayout>
		</div>
	);
}
