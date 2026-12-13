import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { Job, JobDetail, Outcome } from "@/app/routes/home/jobs";
import type { OnLight } from "@/app/routes/home/lights";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { getPostBySlug } from "@/lib/content";

function OutcomeDetails({ outcome }: { outcome: Outcome }) {
	return (
		<AccordionContent className="space-y-3 leading-relaxed">
			<p className="max-w-[60ch]">{outcome.did}</p>
			<ul className="max-w-[60ch] list-disc space-y-1 pl-5 tabular-nums marker:text-primary">
				{outcome.results.map((result) => (
					<li key={result}>{result}</li>
				))}
			</ul>
			{outcome.measured && (
				<p className="max-w-[64ch] text-muted-foreground">{outcome.measured}</p>
			)}
			{outcome.refs.map((ref) => {
				const post = ref.startsWith("blog/") && getPostBySlug(ref.slice(5));
				return (
					post && (
						<Link
							key={ref}
							to={`/${ref}`}
							className="flex min-h-11 items-center gap-2 text-primary underline-offset-4 hover:underline"
						>
							{post.title}{" "}
							<ArrowRight aria-hidden="true" className="size-4 shrink-0" />
						</Link>
					)
				);
			})}
		</AccordionContent>
	);
}

export function JobDetailView({
	detail,
	job,
	onLight,
	litLabel,
}: {
	detail: JobDetail;
	job: Job;
	onLight: OnLight;
	litLabel?: string;
}) {
	return (
		<Accordion type="multiple">
			{detail.work.map((outcome) => {
				const label = `${job.company}: ${outcome.title.toLowerCase()}`;
				const light = () => onLight({ refs: outcome.refs, label });
				return (
					<AccordionItem
						key={outcome.title}
						value={outcome.title}
						onMouseEnter={light}
						onFocus={(event) => {
							// Use the outcome's references rather than the whole job's.
							event.stopPropagation();
							light();
						}}
					>
						<AccordionTrigger className="font-sans hover:no-underline data-[state=open]:text-primary">
							<span className={litLabel === label ? "text-primary" : undefined}>
								{outcome.title}
								<span className="ml-3 hidden text-xs font-normal text-muted-foreground sm:inline">
									{outcome.summary}
								</span>
							</span>
						</AccordionTrigger>
						<OutcomeDetails outcome={outcome} />
					</AccordionItem>
				);
			})}
			<AccordionItem value="scope">
				<AccordionTrigger className="font-sans hover:no-underline data-[state=open]:text-primary">
					Responsibilities and scale
				</AccordionTrigger>
				<AccordionContent className="space-y-4 leading-relaxed">
					<p>{job.body}</p>
					<p>{detail.context}</p>
					<dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[10.5rem_1fr]">
						{detail.owns.map(({ k, v }) => (
							<div key={k} className="contents">
								<dt className="font-medium">{k}</dt>
								<dd className="text-muted-foreground">{v}</dd>
							</div>
						))}
					</dl>
					<p>{detail.also.join(" ")}</p>
					<p>I'm happy to talk about {detail.askMe}</p>
				</AccordionContent>
			</AccordionItem>
		</Accordion>
	);
}
