import type { ReactNode } from "react";
import type { LatentRef } from "@/features/latent/components/latent-focus-map";

export interface Job {
	company: string;
	role: string;
	years: string;
	/** What lights up on the map when this job is hovered. */
	refs: LatentRef[];
	body: ReactNode;
	/** Supporting documents and presentations. */
	links?: { href: string; label: string }[];
	/** The deeper layer: what I own and selected outcomes. */
	detail?: JobDetail;
}

export interface Outcome {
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

export interface JobDetail {
	summary: string;
	highlights: { value: string; short?: string; label: string }[];
	context: string;
	owns: { k: string; v: string }[];
	work: Outcome[];
	also: string[];
	askMe: string;
}

export const JOBS: Job[] = [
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
			summary:
				"I choose models, build evaluations and manage inference costs for AI tools used by teachers and students.",
			highlights: [
				{ value: "2.4s → 0.21s", label: "median alert latency" },
				{
					value: "52.8% lower",
					short: "−52.8%",
					label: "average cost per agent run",
				},
				{ value: "~25", label: "features migrated" },
			],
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
				href: "/papers/4d-slice-genus-thesis.pdf",
				label: "thesis (PDF)",
			},
		],
	},
];
