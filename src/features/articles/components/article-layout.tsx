import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { fmtDate } from "@/lib/format";
import { MarkdownText } from "@/registry/markdown-text";

interface BlogPostLayoutProps {
	title: string;
	date: string;
	category: string;
	excerpt: string;
	quote?: string;
	quoteAuthor?: string;
	children: ReactNode;
	backLink?: string;
	returnRow: string;
	backLabel?: string;
}

export function BlogPostLayout({
	title,
	date,
	category,
	excerpt,
	quote,
	quoteAuthor,
	children,
	backLink = "/blog",
	returnRow,
	backLabel = "Back to Blog",
}: BlogPostLayoutProps) {
	return (
		<article className="mx-auto max-w-4xl space-y-16 pb-24 sm:space-y-20 sm:pb-32">
			<header className="space-y-8">
				<div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
					<time dateTime={date} className="font-mono text-xs tabular-nums">
						{fmtDate(date)}
					</time>
					<Badge variant="outline">{category}</Badge>
				</div>
				<h1 className="animate-in fade-in slide-in-from-bottom-2 font-serif text-4xl italic leading-[0.95] tracking-tight duration-500 sm:text-6xl md:text-7xl">
					<MarkdownText content={title} />
				</h1>
				<div className="max-w-3xl text-lg font-light italic leading-relaxed text-muted-foreground sm:text-xl md:text-2xl">
					<MarkdownText content={excerpt} />
				</div>
			</header>

			{quote && (
				<figure className="border-l-4 border-primary bg-accent px-8 py-8 sm:px-12">
					<blockquote className="text-xl italic leading-snug tracking-tight sm:text-2xl md:text-3xl">
						"{quote}"
					</blockquote>
					{quoteAuthor && (
						<figcaption className="mt-4 text-sm text-muted-foreground">
							— {quoteAuthor}
						</figcaption>
					)}
				</figure>
			)}

			<div className="prose max-w-none space-y-6 font-sans leading-[1.8] text-foreground sm:space-y-8 md:space-y-12">
				{children}
			</div>

			<footer className="space-y-6">
				<Separator />
				<Button asChild variant="ghost" className="-ml-3">
					<Link to={backLink} state={{ returnRow }}>
						<ArrowLeft />
						{backLabel}
					</Link>
				</Button>
			</footer>
		</article>
	);
}
