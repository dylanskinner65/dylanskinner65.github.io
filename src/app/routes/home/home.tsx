import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Experience } from "@/app/routes/home/experience";
import { Lights } from "@/app/routes/home/lights";
import { SectionHeading } from "@/app/routes/home/section-heading";
import { Writing } from "@/app/routes/home/writing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "@/components/ui/item";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
	LatentExplorer,
	useLatentLayout,
} from "@/features/latent/components/latent-explorer";
import {
	LatentFocusMap,
	type LatentRef,
	resolveRefs,
} from "@/features/latent/components/latent-focus-map";
import { TOPIC_COLORS } from "@/features/latent/components/latent-space";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { getAllProjects, getAllTalks } from "@/lib/content";
import { fmtDate } from "@/lib/format";

const byDateDesc = <T extends { date: string }>(a: T, b: T) =>
	new Date(b.date).getTime() - new Date(a.date).getTime();

export function Home() {
	useDocumentMeta({
		title: "Dylan Skinner | AI engineering, math and code",
		description:
			"Dylan Skinner is an AI engineer at SchoolAI. Everything he has written, on agents, reinforcement learning, optimization and topology, laid out as a 3D map you can search by meaning.",
	});

	const { layout } = useLatentLayout();
	const [lit, setLit] = useState<{ refs: LatentRef[]; label: string } | null>(
		null,
	);
	const litDocs = layout && lit ? resolveRefs(layout, lit.refs) : null;

	const projects = [...getAllProjects()].sort(byDateDesc);
	const talks = [...getAllTalks()].sort(byDateDesc);

	const sideCard = (
		<Card size="sm">
			<CardHeader>
				<CardTitle aria-live="polite" className="min-h-[2.5rem] text-lg">
					{lit
						? lit.label
						: "Hover a post, job, project or talk to see where it sits."}
				</CardTitle>
			</CardHeader>
			<CardContent className="space-y-3">
				{layout && (
					<LatentFocusMap
						layout={layout}
						docs={litDocs}
						className="aspect-square"
					/>
				)}
				{layout && (
					<ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
						{layout.topics.map((t, i) => (
							<li key={t.id} className="flex items-center gap-1.5">
								<span
									aria-hidden="true"
									className="size-1.5 rounded-full"
									style={{ background: TOPIC_COLORS[i] }}
								/>
								{t.label}
							</li>
						))}
					</ul>
				)}
				{litDocs?.length === 0 && (
					<Empty className="p-4 md:p-4">
						<EmptyDescription>
							I haven't written about this one yet.
						</EmptyDescription>
					</Empty>
				)}
				{layout && !!litDocs?.length && (
					<ScrollArea className="[&>[data-slot=scroll-area-viewport]]:max-h-48">
						<ItemGroup>
							{litDocs.map((i) => {
								const d = layout.docs[i];
								return (
									<Item key={d.id} asChild size="sm" className="px-2 py-1.5">
										<RouterLink to={d.href}>
											<ItemMedia>
												<span
													className="size-1.5 rounded-full"
													style={{ background: TOPIC_COLORS[d.topic] }}
												/>
											</ItemMedia>
											<ItemContent className="min-w-0">
												<ItemTitle className="block w-full truncate font-normal">
													{d.title}
												</ItemTitle>
											</ItemContent>
											<ArrowUpRight className="size-3 opacity-50" />
										</RouterLink>
									</Item>
								);
							})}
						</ItemGroup>
					</ScrollArea>
				)}
			</CardContent>
		</Card>
	);

	return (
		<div>
			{/* Hero: the whole first screen is the map */}
			<section className="-mt-4 sm:-mt-6 lg:relative lg:left-1/2 lg:-mt-8 lg:w-screen lg:-translate-x-1/2">
				<LatentExplorer
					contentClassName="mx-auto max-w-[77rem] sm:px-10 md:px-18"
					mapClassName="lg:right-[38%]"
					className="h-[calc(100svh-13rem)] min-h-[480px] max-h-[960px] md:h-[calc(100svh-17rem)] w-full border-y"
				>
					<div className="flex items-start gap-4 lg:grid lg:grid-cols-12 lg:gap-12">
						<div className="max-w-xl lg:col-span-7 lg:space-y-2">
							<h1 className="max-lg:sr-only font-serif italic leading-none tracking-tight lg:text-6xl">
								Dylan Skinner
							</h1>
							<p className="leading-relaxed text-muted-foreground max-sm:tracking-tight">
								AI engineer at SchoolAI and a Master's student at Georgia Tech.
								I write about <em className="text-foreground">agents</em>,{" "}
								<em className="text-foreground">RL</em> and{" "}
								<em className="text-foreground">optimization</em>, and the math
								underneath them.
								<span className="hidden lg:inline">
									{" "}
									Every dot here is a section of something I wrote; drag to turn
									it, or search by meaning.
								</span>
							</p>
						</div>
						<img
							src="/me.webp"
							alt="Dylan Skinner"
							className="hidden aspect-[4/5] max-h-[min(30rem,calc(100svh-24rem))] w-full rounded-xl object-cover object-[50%_20%] lg:col-span-5 lg:block"
						/>
					</div>
				</LatentExplorer>
			</section>

			{/* Work, projects and talks, wired to the side map */}
			<section className="mt-6 grid grid-cols-1 gap-12 max-lg:border-t max-lg:pt-5 lg:mt-28 lg:grid-cols-12">
				<div className="space-y-20 lg:col-span-7">
					<Writing onLight={setLit} litLabel={lit?.label} />
					<Experience onLight={setLit} litLabel={lit?.label} />

					<div id="projects">
						<SectionHeading to="/projects">Projects</SectionHeading>
						<div className="space-y-1">
							{projects.map((p) => (
								<Lights
									key={p.slug}
									refs={[`projects/${p.slug}`]}
									label={p.title}
									onLight={setLit}
									active={lit?.label === p.title}
									className="py-4"
								>
									<div className="flex items-baseline justify-between gap-4">
										<RouterLink
											to={`/projects/${p.slug}`}
											className="font-serif text-xl hover:text-primary"
										>
											{p.title}
										</RouterLink>
										<span className="shrink-0 font-mono text-xs text-muted-foreground">
											{p.date.slice(0, 4)}
										</span>
									</div>
									<p className="mt-1.5 max-w-[60ch] text-base leading-relaxed text-foreground/85">
										{p.summary ?? p.description}
									</p>
									<div className="mt-2.5 flex flex-wrap items-center gap-1.5">
										{p.result && <Badge variant="result">{p.result}</Badge>}
										{p.live && (
											<Button
												asChild
												variant="link"
												className="ml-1 h-auto p-0"
											>
												<RouterLink to={p.live}>
													Try the live version (rebuilt on XGBoost)
													<ArrowRight />
												</RouterLink>
											</Button>
										)}
									</div>
								</Lights>
							))}
						</div>
					</div>

					<div id="talks">
						<SectionHeading to="/talks">Talks</SectionHeading>
						<div>
							{talks.map((t) => (
								<Lights
									key={t.slug}
									refs={[`talks/${t.slug}`]}
									label={t.title}
									onLight={setLit}
									active={lit?.label === t.title}
								>
									<Item
										asChild
										size="sm"
										className="px-0 py-3 [a]:hover:bg-transparent"
									>
										<RouterLink to={`/talks/${t.slug}`}>
											<ItemContent>
												<ItemTitle className="font-serif text-lg font-normal group-hover/light:text-primary">
													{t.title}
												</ItemTitle>
												{t.venue && (
													<ItemDescription>{t.venue}</ItemDescription>
												)}
											</ItemContent>
											<ItemActions className="self-start font-mono text-xs text-muted-foreground">
												{fmtDate(t.date, { month: "short", year: "numeric" })}
											</ItemActions>
										</RouterLink>
									</Item>
								</Lights>
							))}
						</div>
					</div>
				</div>
				{/* Side map: lights whatever is hovered on the left */}
				<aside className="hidden lg:col-span-5 lg:block">
					<div className="sticky top-8">{sideCard}</div>
				</aside>
			</section>
		</div>
	);
}
