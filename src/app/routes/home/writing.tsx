import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Lights, type OnLight } from "@/app/routes/home/lights";
import { Button } from "@/components/ui/button";
import selected from "@/content/selected-writing.json";
import { BlogIllustration } from "@/features/articles/components/blog-illustration";
import { TopicDot } from "@/features/latent/components/topic-dot";
import { TopicLabel } from "@/features/latent/components/topic-label";
import { getAllPosts, getPostBySlug } from "@/lib/content";
import { fmtDate } from "@/lib/format";
import { MarkdownText } from "@/registry/markdown-text";

const posts = getAllPosts();
const picks = new Set(selected.map(({ slug }) => slug));
const recent = posts
	.filter(({ slug }) => !picks.has(slug))
	.sort((a, b) => b.date.localeCompare(a.date))
	.slice(0, 4);

export function Writing({
	onLight,
	litLabel,
}: {
	onLight: OnLight;
	litLabel?: string;
}) {
	return (
		<section id="latest" className="@container">
			<div className="flex flex-wrap items-center justify-between gap-x-2 pb-2">
				<h2 className="text-2xl italic @xs:text-3xl @md:text-4xl">
					Selected writing
				</h2>
				<Button
					variant="link"
					asChild
					size="sm"
					className="h-11 px-0 has-[>svg]:px-0"
				>
					<Link to="/blog">
						All {posts.length} posts <ArrowRight aria-hidden="true" />
					</Link>
				</Button>
			</div>
			<ul>
				{selected.map(({ slug, title, summary }) => {
					const post = getPostBySlug(slug);
					if (!post) return null;
					const { topic } = post;
					return (
						<li key={slug} className="border-t">
							<Lights
								refs={[`blog/${slug}`]}
								label={title}
								onLight={onLight}
								active={litLabel === title}
								className={
									litLabel === title
										? "[--illustration-paper:color-mix(in_srgb,var(--accent)_60%,var(--background))]"
										: undefined
								}
							>
								<Link
									to={`/blog/${slug}`}
									className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-md py-4 outline-none focus-visible:ring-2 focus-visible:ring-ring @md:gap-x-6 @md:py-5"
								>
									<div>
										{topic && <TopicLabel topic={topic} className="mb-1" />}
										<h3 className="text-2xl leading-tight text-balance italic group-hover:text-primary @md:text-3xl">
											{title}
										</h3>
									</div>
									{post.illustrated && (
										<BlogIllustration
											slug={slug}
											topic={topic?.index}
											className="w-14 @xs:w-16 @md:row-span-2 @md:w-18"
										/>
									)}
									<p className="col-span-full max-w-[60ch] text-sm leading-relaxed text-pretty text-muted-foreground @sm:text-base @md:col-span-1">
										{summary}
									</p>
								</Link>
							</Lights>
						</li>
					);
				})}
			</ul>
			{recent.length > 0 && (
				<>
					<h3 className="mt-6 mb-1 font-sans text-base font-semibold">
						Recently published
					</h3>
					<ul className="divide-y">
						{recent.map(({ slug, title, date, topic }) => (
							<li key={slug}>
								<Lights
									refs={[`blog/${slug}`]}
									label={title}
									onLight={onLight}
									active={litLabel === title}
								>
									<Link
										to={`/blog/${slug}`}
										className="flex min-h-12 items-baseline gap-2.5 rounded-md py-3 text-sm outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring @sm:text-base"
									>
										{topic && <TopicDot topic={topic.index} />}
										<span className="flex min-w-0 flex-1 flex-col gap-1 @md:flex-row @md:items-baseline @md:justify-between @md:gap-3">
											<MarkdownText
												className="min-w-0 break-words"
												content={title}
											/>
											<time
												dateTime={date}
												className="shrink-0 font-mono text-xs text-muted-foreground"
											>
												{fmtDate(date)}
											</time>
										</span>
									</Link>
								</Lights>
							</li>
						))}
					</ul>
				</>
			)}
		</section>
	);
}
