import { ArrowRight, ArrowUpRight } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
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
import { cn } from "@/lib/utils";
import {
	LatentExplorer,
	useLatentLayout,
} from "../components/latent/LatentExplorer";
import {
	LatentFocusMap,
	type LatentRef,
	resolveRefs,
} from "../components/latent/LatentFocusMap";
import { TOPIC_COLORS } from "../components/latent/LatentSpace";
import { MarkdownText } from "../components/MarkdownText";
import { getAllPosts, getAllProjects, getAllTalks } from "../hooks/useContent";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

interface Job {
	company: string;
	role: string;
	years: string;
	/** What lights up on the map when this job is hovered. */
	refs: LatentRef[];
	body: ReactNode;
	/** Chips; `em` is the highlighted number, if any. */
	links?: { href: string; label: string }[];
	/** The deeper layer: what I own and selected outcomes. */
	detail?: JobDetail;
}

interface Outcome {
	title: string;
	/** One line shown while the row is collapsed. */
	summary: string;
	did: ReactNode;
	results: string[];
	/** How the numbers were measured, and their limits. */
	measured?: string;
	/** Posts that light up on the side map; empty if I haven't written one. */
	refs: LatentRef[];
}

interface JobDetail {
	context: string;
	owns: { k: string; v: string }[];
	work: Outcome[];
	also: string[];
	askMe: string;
}

const JOBS: Job[] = [
	{
		company: "SchoolAI",
		role: "AI Engineer",
		years: "Mar 2025 – now",
		refs: ["topic:0"],
		body: (
			<>
				My title is AI Engineer, and most of my work is the AI side of SchoolAI:
				picking models, writing evals, and working with our inference vendors.
				When someone wants to change a model or a prompt, I'm usually who they
				run it by.
			</>
		),
		detail: {
			context:
				"SchoolAI builds AI tools for teachers and students. From Oct 25 to Nov 23, 2026 the platform served 12.4B tokens a day across 51 production agents. That is the platform's scale, not my output, but it is where my decisions land.",
			owns: [
				{
					k: "Model selection",
					v: "Which model runs each agent, and when we switch.",
				},
				{
					k: "Evals",
					v: "How we tell whether a model or prompt change made things better, safety included.",
				},
				{
					k: "Cost",
					v: "What an agent run costs, and lowering it without losing quality.",
				},
				{
					k: "Inference vendors",
					v: "Evaluation, negotiation, rate limits and capacity planning.",
				},
				{ k: "Agent infrastructure", v: "Our internal TypeScript Agent SDK." },
			],
			work: [
				{
					title: "Student-safety alerts",
					summary: "p50 2.4s → 0.21s · false alarms 26/144 → 7/144",
					did: (
						<>
							Critical alerts screen 360K to 415K student messages every school
							day. A missed alert is the worst outcome; false alarms are next,
							because they teach people to ignore alerts. I replaced a chain of
							LLM guardrails with a small decision model that answers seven
							questions about each message. Clear messages pass without a
							generative model, likely alerts get a short explanation, and
							uncertain cases or provider failures go to a stronger model. I
							also wrote the labeling guide and the held-out evals, and rolled
							it out behind a flag.
						</>
					),
					results: [
						"p50 latency: about 2.4s → 0.21s",
						"Estimated cost per screened message: down about 73%",
						"False alarms: 26 of 144 → 7 of 144, with no missed alerts on the held-out positives",
						"False alarms on role-play: 17 of 32 → 1 of 32",
					],
					measured:
						"Latency is production p50. Cost is an estimate from production telemetry. The false-alarm counts come from small held-out synthetic sets, not live traffic, so I show counts rather than percentages.",
					refs: [],
				},
				{
					title: "Cost per agent run",
					summary: "average cost per run down 52.8%",
					did: (
						<>
							I changed models and prompts across our app experiences, judging
							each change on cost per run and on our evals, including safety.
						</>
					),
					results: [
						"Average cost per agent run: down 52.8% across app experiences",
						"On one user-facing agent: cost per run down 75% while its safety eval rose from 90% to 94.5%",
					],
					refs: ["blog/prompting-an-agent"],
				},
				{
					title: "Agent SDK",
					summary: "~25 features migrated, legacy engine retired",
					did: (
						<>
							I co-built our internal TypeScript Agent SDK with the apprentice I
							was mentoring and led its launch. It handles what every agent
							needs: model fallbacks, prompt caching, MCP tools and streaming
							timeouts. Then I moved about 25 AI features onto it and retired
							the legacy workflow engine.
						</>
					),
					results: [
						"New agents start with fallbacks, caching and tools already handled",
						"One code path for AI features instead of two",
					],
					refs: [
						"blog/agents-are-just-a-while-loop",
						"blog/choosing-an-agent-framework",
						"blog/tools-as-ux-for-the-model",
					],
				},
				{
					title: "Worksheet grader",
					summary: "98.1% agreement with teachers · 81% graded by code",
					did: (
						<>
							A tiered grader for photographed classwork. Code grades what it
							can, a decision model takes the next tier, and a frontier model
							sees only what is left.
						</>
					),
					results: [
						"98.1% agreement with teacher grades",
						"No wrong full-credit awards",
						"81% of questions graded by code alone",
					],
					measured:
						"Compared with teacher grades on 31 real papers (314 questions). A small set, so treat it as indicative.",
					refs: [],
				},
				{
					title: "Back-to-school capacity",
					summary: "no large minimum commitment",
					did: (
						<>
							I led the inference vendor evaluation and capacity planning for
							back-to-school traffic: a dedicated GPU proof of concept, capacity
							forecasts from observed school-hour traffic, and negotiated rate
							limits.
						</>
					),
					results: [
						"The capacity and rate limits we needed, without a large minimum commitment",
					],
					measured: "I don't share vendor names, prices or terms.",
					refs: [],
				},
				{
					title: "KORA child-safety benchmark",
					summary: "runs against our agents, ~20× faster harness",
					did: (
						<>
							I extended the KORA child-safety benchmark with adapters for our
							teacher and student agents and added repeatable, resumable
							campaigns, then made its harness about 20× faster.
						</>
					),
					results: [
						"We can run an outside benchmark against the agents students actually use, and rerun it after every change",
					],
					refs: [],
				},
			],
			also: [
				"Cut CI test time from 15m38s to 1m31s.",
				"Mentored a UVU apprentice, who was then hired full-time.",
			],
			askMe:
				"choosing or switching a model, changing a prompt on an agent that matters, evals, cost per run, and inference capacity.",
		},
	},
	{
		company: "e-TeleQuote",
		role: "Data Scientist",
		years: "2024 – 2025",
		refs: [
			"blog/mle",
			"blog/linear-regression",
			"blog/aic-bic",
			"blog/gradient-boosting",
			"blog/xgboost",
			"blog/kernel-density-estimation",
		],
		body: (
			<>
				I worked with the finance and sales teams to turn their data into
				decisions, using Bayesian hierarchical models, CatBoost and
				gamma-Poisson models.
			</>
		),
	},
	{
		company: "BYU Mathematics",
		role: "Research Assistant",
		years: "2021 – 2024",
		refs: [
			"topic:5",
			"projects/deep-knots-rl",
			"blog/ppo",
			"talks/theoretical-math-and-deep-rl",
			"talks/braid-representations-and-knot-theory",
			"talks/using-deep-rl-to-generate-slice-surfaces",
		],
		body: (
			<>
				With{" "}
				<a
					href="https://science.byu.edu/directory/mark-hughes"
					target="_blank"
					rel="noreferrer"
					className="text-primary underline-offset-4 hover:underline"
				>
					Dr. Mark Hughes
				</a>
				, I trained PPO agents to find slice surfaces of knots, an approach to
				computing their 4D slice genus. I presented the work at JMM in Boston
				and San Francisco and wrote it up as my honors thesis.
			</>
		),
		links: [
			{
				href: "/slides/using-deep-rl-to-generate-slice-surfaces.pdf",
				label: "JMM Boston slides",
			},
			{
				href: "/slides/braid-representations-and-knot-theory.pdf",
				label: "JMM SF slides",
			},
			{
				href: "/Using Deep Learning Techniques to Find the 4D Slice Genus of a Kn.pdf",
				label: "thesis (PDF)",
			},
		],
	},
];

const byDateDesc = <T extends { date: string }>(a: T, b: T) =>
	new Date(b.date).getTime() - new Date(a.date).getTime();

function fmtDate(date: string, opts: Intl.DateTimeFormatOptions) {
	return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", opts);
}

type OnLight = (v: { refs: LatentRef[]; label: string }) => void;

function SectionHeading({
	children,
	to,
	more,
}: {
	children: ReactNode;
	to?: string;
	more?: string;
}) {
	return (
		<div className="mb-6 flex items-baseline justify-between border-b pb-3">
			<h2 className="font-serif text-3xl italic tracking-tight sm:text-4xl">
				{children}
			</h2>
			{to && (
				<Button
					asChild
					variant="link"
					size="sm"
					className="h-auto p-0 text-sm text-muted-foreground hover:text-primary"
				>
					<RouterLink to={to}>
						{more ?? "all"}
						<ArrowRight />
					</RouterLink>
				</Button>
			)}
		</div>
	);
}

/**
 * Hovering or focusing anything inside lights `refs` on the side map. The
 * light stays on after the pointer leaves, so the list under the map can be
 * clicked.
 */
function Lights({
	refs,
	label,
	onLight,
	active = false,
	className,
	children,
}: {
	refs: LatentRef[];
	label: string;
	onLight: OnLight;
	active?: boolean;
	className?: string;
	children: ReactNode;
}) {
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: hover only previews; the links inside are the real controls
		<div
			className={cn(
				"group/light -mx-4 rounded-lg px-4 transition-colors hover:bg-accent/60",
				active && "bg-accent/60",
				className,
			)}
			onMouseEnter={() => onLight({ refs, label })}
			onFocus={() => onLight({ refs, label })}
		>
			{children}
		</div>
	);
}

function Label({ children }: { children: ReactNode }) {
	return <h4 className="mb-2 font-serif text-lg italic">{children}</h4>;
}

/** What I own, then selected outcomes as rows that open in place. */
function JobDetailView({
	detail,
	company,
	onLight,
	litLabel,
}: {
	detail: JobDetail;
	company: string;
	onLight: OnLight;
	litLabel?: string;
}) {
	const labelOf = (w: Outcome) => `${company}: ${w.title.toLowerCase()}`;
	const light = (w: Outcome) => onLight({ refs: w.refs, label: labelOf(w) });
	const [open, setOpen] = useState(() =>
		detail.work.slice(0, 1).map((w) => w.title),
	);

	return (
		<div className="mt-5 space-y-6">
			<p className="max-w-[64ch] text-sm leading-relaxed text-muted-foreground">
				{detail.context}
			</p>

			<div>
				<Label>What I own</Label>
				<dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[10.5rem_1fr]">
					{detail.owns.map((o) => (
						<div key={o.k} className="contents">
							<dt className="font-medium">{o.k}</dt>
							<dd className="text-foreground/80">{o.v}</dd>
						</div>
					))}
				</dl>
			</div>

			<div>
				<Label>Selected work</Label>
				<Accordion
					type="multiple"
					value={open}
					onValueChange={(next) => {
						const opened = next.find((t) => !open.includes(t));
						const w = detail.work.find((x) => x.title === opened);
						if (w) light(w);
						setOpen(next);
					}}
					className="border-y"
				>
					{detail.work.map((w) => (
						<AccordionItem
							key={w.title}
							value={w.title}
							className={cn(
								"-mx-2 rounded-md px-2 transition-colors",
								litLabel === labelOf(w) && "bg-accent/60",
							)}
							onMouseEnter={() => light(w)}
							onFocus={(e) => {
								// the row's own refs, not the whole job's
								e.stopPropagation();
								light(w);
							}}
						>
							<AccordionTrigger className="py-2.5 font-sans hover:no-underline">
								<span className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
									<span className="text-sm font-medium">{w.title}</span>
									<span className="font-mono text-xs font-normal tabular-nums text-muted-foreground">
										{w.summary}
									</span>
								</span>
							</AccordionTrigger>
							<AccordionContent className="space-y-3 leading-relaxed">
								<p className="max-w-[60ch] text-foreground/85">{w.did}</p>
								<ul className="max-w-[60ch] list-disc space-y-1 pl-5 text-sm tabular-nums marker:text-primary">
									{w.results.map((r) => (
										<li key={r}>{r}</li>
									))}
								</ul>
								{w.measured && (
									<p className="max-w-[64ch] text-xs text-muted-foreground">
										<span className="font-medium text-foreground/70">
											How it was measured:
										</span>{" "}
										{w.measured}
									</p>
								)}
							</AccordionContent>
						</AccordionItem>
					))}
				</Accordion>
				<p className="mt-3 max-w-[64ch] text-sm text-foreground/80">
					<span className="mr-2 font-medium text-foreground">Also:</span>
					{detail.also.join(" ")}
				</p>
			</div>

			<p className="text-sm text-foreground/85">
				<span className="font-medium text-foreground">Happy to talk about</span>{" "}
				{detail.askMe}
			</p>
		</div>
	);
}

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

	const postTopic = (slug: string) => {
		if (!layout) return null;
		const [i] = resolveRefs(layout, [`blog/${slug}`]);
		return i === undefined ? null : layout.docs[i].topic;
	};

	const latest = [...getAllPosts()].sort(byDateDesc).slice(0, 3);
	const projects = [...getAllProjects()].sort(byDateDesc);
	const talks = [...getAllTalks()].sort(byDateDesc);

	const sideCard = (
		<Card className="gap-3 py-4">
			<CardHeader className="px-4">
				<CardTitle
					aria-live="polite"
					className="min-h-[2.5rem] font-serif text-lg font-normal leading-snug"
				>
					{lit
						? lit.label
						: "Hover a post, job, project or talk to see where it sits."}
				</CardTitle>
			</CardHeader>
			<CardContent className="space-y-3 px-4">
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
			<section className="relative left-1/2 w-screen -translate-x-1/2 -mt-4 sm:-mt-8">
				<LatentExplorer
					contentClassName="mx-auto max-w-[77rem] sm:px-10 md:px-18"
					mapClassName="lg:right-[38%]"
					className="h-[calc(100svh-13rem)] min-h-[480px] max-h-[960px] md:h-[calc(100svh-17rem)] w-full border-y"
				>
					<div className="flex items-start gap-4 lg:grid lg:grid-cols-12 lg:gap-12">
						<div className="max-w-xl space-y-2 lg:col-span-7">
							<h1 className="font-serif text-4xl italic leading-none tracking-tight sm:text-6xl">
								Dylan Skinner
							</h1>
							<p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
								AI engineer at SchoolAI and a Master's student at Georgia Tech.
								I write about <em className="text-foreground">agents</em>,{" "}
								<em className="text-foreground">RL</em> and{" "}
								<em className="text-foreground">optimization</em>, and the math
								underneath them. Every dot here is a section of something I
								wrote; drag to turn it, or search by meaning.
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
			<section className="mt-20 grid gap-12 sm:mt-28 lg:grid-cols-12">
				<div className="space-y-20 lg:col-span-7">
					{/* Latest writing */}
					<div id="latest">
						<SectionHeading to="/blog" more="all writing">
							Latest
						</SectionHeading>
						<div className="space-y-1">
							{latest.map((post) => {
								const topic = postTopic(post.slug);
								return (
									<Lights
										key={post.slug}
										refs={[`blog/${post.slug}`]}
										label={post.title}
										onLight={setLit}
										active={lit?.label === post.title}
										className="py-4"
									>
										<div className="flex items-baseline justify-between gap-4">
											<RouterLink
												to={`/blog/${post.slug}`}
												className="flex items-baseline gap-2.5 font-serif text-xl hover:text-primary"
											>
												{topic !== null && (
													<span
														aria-hidden="true"
														className="size-2 shrink-0 -translate-y-0.5 rounded-full"
														style={{ background: TOPIC_COLORS[topic] }}
													/>
												)}
												<MarkdownText content={post.title} />
											</RouterLink>
											<span className="shrink-0 font-mono text-xs text-muted-foreground">
												{fmtDate(post.date, { month: "short", day: "numeric" })}
											</span>
										</div>
										<p className="mt-1.5 max-w-[60ch] text-[15px] leading-relaxed text-foreground/85">
											<MarkdownText content={post.description} />
										</p>
									</Lights>
								);
							})}
						</div>
					</div>
					<div id="experience">
						<SectionHeading>Work</SectionHeading>
						<div className="space-y-2">
							{JOBS.map((job) => (
								<Lights
									key={job.company}
									refs={job.refs}
									label={`${job.company}: related writing`}
									onLight={setLit}
									active={
										!job.detail &&
										lit?.label === `${job.company}: related writing`
									}
									// a long job tints its outcome rows instead of the whole block
									className={cn("py-5", job.detail && "hover:bg-transparent")}
								>
									<div className="flex items-baseline justify-between gap-4">
										<h3 className="font-serif text-2xl">
											{job.company}
											<span className="ml-2 font-sans text-sm text-muted-foreground">
												{job.role}
											</span>
										</h3>
										<span className="shrink-0 font-mono text-xs text-muted-foreground">
											{job.years}
										</span>
									</div>
									<p className="mt-2 max-w-[60ch] leading-relaxed text-foreground/85">
										{job.body}
									</p>
									{job.links && (
										<div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
											{job.links.map((l) => (
												<Button
													key={l.href}
													asChild
													variant="link"
													className="h-auto p-0"
												>
													<a href={l.href} target="_blank" rel="noreferrer">
														{l.label}
													</a>
												</Button>
											))}
										</div>
									)}
									{job.detail && (
										<JobDetailView
											detail={job.detail}
											company={job.company}
											onLight={setLit}
											litLabel={lit?.label}
										/>
									)}
								</Lights>
							))}
							<p className="pt-2 text-sm leading-relaxed text-muted-foreground">
								<span className="font-medium text-foreground">Earlier:</span>{" "}
								Harbor Health, data science intern (2023): time series
								forecasting and LLM-based data matching. BYU, R teaching
								assistant (2022).
							</p>
						</div>
					</div>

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
									<p className="mt-1.5 max-w-[60ch] text-[15px] leading-relaxed text-foreground/85">
										{p.summary ?? p.description}
									</p>
									<div className="mt-2.5 flex flex-wrap items-center gap-1.5">
										{p.result && (
											<Badge
												variant="secondary"
												className="bg-primary/10 font-mono text-primary"
											>
												{p.result}
											</Badge>
										)}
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
