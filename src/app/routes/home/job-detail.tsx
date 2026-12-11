import { type ReactNode, useState } from "react";
import type { JobDetail, Outcome } from "@/app/routes/home/jobs";
import type { OnLight } from "@/app/routes/home/lights";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

function Label({ children }: { children: ReactNode }) {
	return <h4 className="mb-2 font-serif text-lg italic">{children}</h4>;
}

/** What I own, then selected outcomes as rows that open in place. */
export function JobDetailView({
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
