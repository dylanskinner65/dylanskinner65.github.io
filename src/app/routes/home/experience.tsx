import { ArrowRight, X } from "lucide-react";
import { JobDetailView } from "@/app/routes/home/job-detail";
import { JOBS, type Job, type JobDetail } from "@/app/routes/home/jobs";
import { Lights, type OnLight } from "@/app/routes/home/lights";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
	Sheet,
	SheetClose,
	SheetContent,
	SheetDescription,
	SheetTitle,
	SheetTrigger,
} from "@/components/ui/sheet";

type MapProps = { onLight: OnLight; litLabel?: string };

function JobSummary({
	job,
	detail,
	...map
}: MapProps & { job: Job; detail: JobDetail }) {
	return (
		<div className="pb-2">
			<div className="flex flex-wrap items-baseline justify-between gap-x-4">
				<h3 className="text-3xl italic">{job.company}</h3>
				<span className="font-mono text-xs text-muted-foreground">
					{job.years}
				</span>
			</div>
			<p className="text-sm text-muted-foreground">{job.role}</p>
			<p className="mt-3 max-w-[60ch] leading-relaxed text-muted-foreground">
				{detail.summary}
			</p>
			<ul className="my-3 space-y-2 text-sm text-muted-foreground">
				{detail.highlights.slice(0, 2).map(({ value, label }) => (
					<li key={label}>
						<strong className="mr-2 font-semibold text-foreground tabular-nums">
							{value}
						</strong>{" "}
						{label}
					</li>
				))}
			</ul>
			<Sheet>
				<SheetTrigger asChild>
					<Button variant="link" className="h-11 px-0 has-[>svg]:px-0">
						Full {job.company} experience <ArrowRight aria-hidden="true" />
					</Button>
				</SheetTrigger>
				<SheetContent
					side="bottom"
					showCloseButton={false}
					className="mx-auto max-h-[88dvh] max-w-2xl gap-0 rounded-t-xl bg-card pb-[env(safe-area-inset-bottom)]"
				>
					<div className="flex shrink-0 items-center justify-between gap-2 px-5 pt-3 sm:px-8">
						<SheetTitle className="text-3xl font-normal italic">
							{job.company}
						</SheetTitle>
						<SheetClose asChild>
							<Button
								variant="ghost"
								size="icon-lg"
								className="size-11"
								aria-label="Close experience"
							>
								<X />
							</Button>
						</SheetClose>
					</div>
					<div className="overflow-y-auto overscroll-contain px-5 pt-2 pb-6 sm:px-8">
						<SheetDescription>
							{job.role} · {job.years}
						</SheetDescription>
						<p className="mt-3 max-w-[60ch] leading-relaxed">
							{detail.summary}
						</p>
						<dl className="my-4 flex flex-wrap justify-between gap-x-2 gap-y-4 border-y py-4">
							{detail.highlights.map(({ value, label, short }) => (
								<div
									className="flex flex-col-reverse justify-end gap-1 w-min sm:w-auto"
									key={label}
								>
									<dt className="max-w-36 text-xs text-muted-foreground">
										{label.charAt(0).toUpperCase() + label.slice(1)}
									</dt>
									<dd className="whitespace-nowrap text-lg min-[360px]:text-xl sm:text-2xl font-semibold tracking-tight text-primary tabular-nums">
										{short ?? value}
									</dd>
								</div>
							))}
						</dl>
						<JobDetailView detail={detail} job={job} {...map} />
					</div>
				</SheetContent>
			</Sheet>
		</div>
	);
}

function EarlierJob({ job }: { job: Job }) {
	return (
		<AccordionItem value={job.company}>
			<AccordionTrigger className="items-center gap-2 font-sans font-normal hover:text-primary hover:no-underline">
				<span>
					<span className="block font-serif text-xl italic sm:text-2xl">
						{job.company}
					</span>
					<span className="text-muted-foreground">{job.role}</span>
				</span>
				<span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground">
					{job.years}
				</span>
			</AccordionTrigger>
			<AccordionContent className="leading-relaxed">
				<p className="max-w-[60ch]">{job.body}</p>
				{job.links && (
					<div className="mt-2 flex flex-wrap gap-x-4">
						{job.links.map((link) => (
							<Button
								key={link.href}
								asChild
								variant="link"
								className="h-11 px-0"
							>
								<a href={link.href} target="_blank" rel="noreferrer">
									{link.label}
								</a>
							</Button>
						))}
					</div>
				)}
			</AccordionContent>
		</AccordionItem>
	);
}

export function Experience({ onLight, litLabel }: MapProps) {
	return (
		<section id="experience">
			<h2 className="mb-4 text-3xl italic sm:text-4xl">Experience</h2>
			<div className="divide-y border-b">
				{JOBS.map((job) => {
					const label = `${job.company}: related writing`;
					return (
						<div key={job.company}>
							<Lights
								refs={job.refs}
								label={label}
								onLight={onLight}
								active={!job.detail && litLabel === label}
								className={job.detail && "hover:bg-transparent"}
							>
								{job.detail ? (
									<JobSummary
										job={job}
										detail={job.detail}
										onLight={onLight}
										litLabel={litLabel}
									/>
								) : (
									<Accordion type="single" collapsible>
										<EarlierJob job={job} />
									</Accordion>
								)}
							</Lights>
						</div>
					);
				})}
			</div>
			<p className="mt-4 text-sm leading-relaxed text-muted-foreground">
				At Harbor Health, I worked on time series forecasting and LLM-based data
				matching as a data science intern (2023). I also taught R as a teaching
				assistant at BYU (2022).
			</p>
		</section>
	);
}
