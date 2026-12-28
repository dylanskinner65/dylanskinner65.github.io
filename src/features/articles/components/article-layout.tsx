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
	/** Where to go from here, above the return link. */
	readNext?: ReactNode;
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
	readNext,
}: BlogPostLayoutProps) {
	return (
		<article className="mx-auto max-w-4xl space-y-10 pb-24 text-base leading-relaxed md:text-lg md:leading-relaxed">
			<header className="mx-auto max-w-[64ch] space-y-5">
				<div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
					<time dateTime={date} className="font-mono text-xs tabular-nums">
						{fmtDate(date)}
					</time>
					<Badge variant="outline">{category}</Badge>
				</div>
				<h1 className="font-serif text-4xl italic leading-[1.15] tracking-tight sm:text-5xl">
					<MarkdownText content={title} />
				</h1>
				<div className="text-lg italic text-muted-foreground sm:text-xl sm:leading-relaxed">
					<MarkdownText content={excerpt} />
				</div>
			</header>

			{quote && (
				<figure className="mx-auto max-w-[64ch] space-y-2">
					<blockquote className="font-serif text-xl italic leading-snug">
						“{quote}”
					</blockquote>
					{quoteAuthor && (
						<figcaption className="text-sm text-muted-foreground">
							— {quoteAuthor}
						</figcaption>
					)}
				</figure>
			)}

			<div className="space-y-8">{children}</div>

			<footer className="@container/rows mx-auto max-w-[64ch] space-y-6">
				<Separator />
				{readNext && (
					<>
						{readNext}
						<Separator />
					</>
				)}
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
