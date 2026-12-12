import { Activity, ArrowRight } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { MarkdownPage } from "@/features/articles/components/markdown-page";
import { useContentBody } from "@/hooks/use-content-body";
import { getProjectBySlug, projectPages } from "@/lib/content";
import { pageSearch } from "@/lib/pagination";

function NhlPredictorCta() {
	return (
		<Card variant="callout" className="not-prose mb-16">
			<CardHeader>
				<div className="flex flex-wrap items-center gap-2">
					<Badge>
						<span className="inline-flex size-1.5 rounded-full bg-primary-foreground" />
						Interactive Live Dashboard
					</Badge>
					<span className="text-sm text-muted-foreground">
						Active homelab container
					</span>
				</div>
				<CardTitle className="text-2xl sm:text-3xl">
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

export function Project() {
	const { slug } = useParams();
	const project = slug ? getProjectBySlug(slug) : undefined;
	const { content, error, retry } = useContentBody("project", slug);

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
			backLink={`/projects${pageSearch(projectPages.pageOf(project.slug))}#${project.slug}`}
			backLabel="Back to Projects"
			beforeArticle={project.slug === "nhl-predictor" && <NhlPredictorCta />}
		/>
	);
}
