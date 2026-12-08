import { Activity, ArrowRight } from "lucide-react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { MarkdownPage } from "../components/MarkdownPage";
import { getProjectBySlug, useContentBody } from "../hooks/useContent";

function NhlPredictorCta() {
	return (
		<Card className="not-prose mb-16 border-primary/30 bg-accent">
			<CardHeader>
				<div className="flex flex-wrap items-center gap-2">
					<Badge>
						<span className="relative flex size-1.5">
							<span className="absolute inline-flex size-full animate-ping rounded-full bg-primary-foreground opacity-75" />
							<span className="relative inline-flex size-1.5 rounded-full bg-primary-foreground" />
						</span>
						Interactive Live Dashboard
					</Badge>
					<span className="font-mono text-[11px] text-muted-foreground">
						Active homelab container
					</span>
				</div>
				<CardTitle className="font-serif text-2xl font-normal italic sm:text-3xl">
					Real-Time Win Predictor
				</CardTitle>
				<CardDescription className="max-w-2xl text-base">
					A live tracker performing sub-millisecond dynamic XGBoost & rolling
					Bayesian calculations. View live schedule, event scrubbing logs, and
					real-time win probability curves.
				</CardDescription>
			</CardHeader>
			<CardFooter>
				<Button asChild size="lg">
					<Link to="/live-nhl">
						<Activity />
						Launch Live App
						<ArrowRight />
					</Link>
				</Button>
			</CardFooter>
		</Card>
	);
}

export function DynamicProject() {
	const { slug } = useParams();
	const [searchParams] = useSearchParams();
	const project = slug ? getProjectBySlug(slug) : undefined;
	const { content, error, retry } = useContentBody("project", slug);

	const fromPage = searchParams.get("fromPage") || "1";

	if (!project) {
		return <Navigate to="/projects" replace />;
	}

	return (
		<MarkdownPage
			item={project}
			content={content}
			contentError={error}
			onRetryContent={retry}
			fallbackExcerpt="Project exploration."
			backLink={`/projects?page=${fromPage}#${project.slug}`}
			backLabel="Back to Projects"
			beforeArticle={project.slug === "nhl-predictor" && <NhlPredictorCta />}
		/>
	);
}
