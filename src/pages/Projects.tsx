import { ArrowRight } from "lucide-react";
import { useLayoutEffect } from "react";
import {
	Link as RouterLink,
	useLocation,
	useSearchParams,
} from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardAction,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Pager } from "../components/ContentList";
import { MarkdownText } from "../components/MarkdownText";
import { PageHeader } from "../components/PageHeader";
import { getAllProjects } from "../hooks/useContent";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

const PER_PAGE = 6;

export function Projects() {
	useDocumentMeta({
		title: "Projects | Dylan Skinner",
		description:
			"A collection of Dylan Skinner's projects spanning agentic AI, machine learning, and 4D topology research.",
	});

	const location = useLocation();
	const [searchParams, setSearchParams] = useSearchParams();

	const projects = [...getAllProjects()].sort(
		(a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
	);

	// Current page lives in the URL so the back link from a project returns here
	const page = Number.parseInt(searchParams.get("page") || "1", 10);
	const pages = Math.ceil(projects.length / PER_PAGE);

	// Scroll to the project we came back from, if any
	useLayoutEffect(() => {
		const hash = location.hash.replace("#", "");
		if (hash) {
			document
				.getElementById(hash)
				?.scrollIntoView({ behavior: "smooth", block: "center" });
		} else if (!searchParams.has("page")) {
			window.scrollTo(0, 0);
		}
	}, [location.hash, searchParams]);

	return (
		<div className="space-y-10">
			<PageHeader eyebrow={`${projects.length} projects`} title="Projects." />

			<div className="grid gap-4 md:grid-cols-2">
				{projects.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((p) => (
					<RouterLink
						key={p.slug}
						id={p.slug}
						to={`/projects/${p.slug}?fromPage=${page}`}
						className="group rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
					>
						<Card className="h-full transition-colors group-hover:border-primary/40">
							<CardHeader>
								<CardDescription className="font-mono text-[11px] uppercase tracking-wider">
									{p.category} · {p.date.slice(0, 4)}
								</CardDescription>
								<CardAction>
									<ArrowRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
								</CardAction>
								<CardTitle className="font-serif text-2xl font-normal italic leading-tight group-hover:text-primary sm:text-3xl">
									<MarkdownText content={p.title} />
								</CardTitle>
								<CardDescription className="line-clamp-3 text-base">
									<MarkdownText content={p.summary ?? p.description} />
								</CardDescription>
							</CardHeader>
							{(p.result || p.stack?.length) && (
								<CardFooter className="mt-auto flex-wrap gap-1.5">
									{p.result && (
										<Badge
											variant="secondary"
											className="bg-primary/10 font-mono text-primary"
										>
											{p.result}
										</Badge>
									)}
									{p.stack?.map((s) => (
										<Badge
											key={s}
											variant="outline"
											className="font-mono font-normal text-muted-foreground"
										>
											{s}
										</Badge>
									))}
								</CardFooter>
							)}
						</Card>
					</RouterLink>
				))}
			</div>

			<Pager
				page={page}
				pages={pages}
				onPage={(p) => {
					setSearchParams({ page: p.toString() });
					window.scrollTo({ top: 0, behavior: "smooth" });
				}}
			/>
		</div>
	);
}
