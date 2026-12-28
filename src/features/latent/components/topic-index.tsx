import { Link as RouterLink } from "react-router-dom";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import type { LatentLayout } from "@/features/latent/api/data";
import { TopicDot } from "@/features/latent/components/topic-dot";
import { cn } from "@/lib/utils";
import { MarkdownText } from "@/registry/markdown-text";

/** Keyboard alternative to picking a dot. A heading can span several chunks. */
export function TopicIndex({
	layout,
	topic,
	expanded,
	onExpand,
	onTopic,
	onBrowse,
	onSelect,
}: {
	layout: LatentLayout;
	topic: number | null;
	/** The ids of the titles that are unfolded, in any topic. */
	expanded: string[];
	onExpand: (docs: string[]) => void;
	onTopic?: (topic: number | null) => void;
	/** Called when a title is expanded or folded, or a section is opened. */
	onBrowse: () => void;
	onSelect: (chunk: number) => void;
}) {
	const sections = layout.docs.map((): number[] => []);
	layout.chunks.forEach((chunk, i) => {
		sections[chunk.doc].push(i);
	});
	return (
		<div className="space-y-5">
			<p className="text-sm text-muted-foreground">
				{onTopic &&
					"Choose a dot to read a section or a topic to highlight it. "}
				Expand a title to browse its sections.
			</p>
			{layout.topics.map((t, i) => {
				const docs = layout.docs.flatMap((doc, index) =>
					doc.topic === i ? [index] : [],
				);
				const ids = docs.map((index) => layout.docs[index].id);
				const on = topic === i;
				return (
					<section key={t.id} className="space-y-1.5">
						<h2 className="font-serif text-lg italic">
							{onTopic ? (
								<button
									type="button"
									aria-pressed={on}
									onClick={() => onTopic(on ? null : i)}
									className={cn(
										"-mx-2 flex items-center gap-2 rounded-md px-2 py-1 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
										on && "bg-accent",
									)}
								>
									<TopicDot topic={i} className="size-2.5" />
									{t.label}
									<span className="font-mono text-xs not-italic text-muted-foreground">
										{docs.length}
									</span>
								</button>
							) : (
								t.label
							)}
						</h2>
						<Accordion
							type="multiple"
							className="pl-4.5"
							value={expanded.filter((id) => ids.includes(id))}
							onValueChange={(open) => {
								onBrowse();
								onExpand([
									...expanded.filter((id) => !ids.includes(id)),
									...open,
								]);
							}}
						>
							{docs.map((index) => {
								const doc = layout.docs[index];
								return (
									<AccordionItem key={doc.id} value={doc.id}>
										<AccordionTrigger className="py-2 font-normal">
											<MarkdownText content={doc.title} />
										</AccordionTrigger>
										<AccordionContent className="pb-2">
											<ol>
												{sections[index].map((id, n) => (
													<li key={layout.chunks[id].id}>
														<button
															type="button"
															data-section={layout.chunks[id].id}
															onClick={() => {
																onBrowse();
																onSelect(id);
															}}
															className="flex w-full items-baseline gap-2 rounded-md px-2 py-2 text-left hover:bg-accent focus-visible:ring-inset focus-visible:ring-2 focus-visible:ring-ring"
														>
															<span className="font-mono text-xs text-muted-foreground">
																{n + 1}
															</span>
															<MarkdownText
																content={
																	layout.chunks[id].heading || "Introduction"
																}
															/>
														</button>
													</li>
												))}
											</ol>
											<RouterLink
												to={doc.href}
												className="block px-2 py-2 text-primary hover:underline"
											>
												Read in full
												<span className="sr-only"> {doc.title}</span>
											</RouterLink>
										</AccordionContent>
									</AccordionItem>
								);
							})}
						</Accordion>
					</section>
				);
			})}
		</div>
	);
}
