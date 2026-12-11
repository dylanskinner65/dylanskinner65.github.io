import { AlertTriangle, ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardAction,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { LiveNhlDashboard } from "@/features/nhl/components/live-nhl-dashboard";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { isSupabaseConfigured } from "@/lib/supabase";

function DashboardUnavailable() {
	useDocumentMeta({
		title: "Live NHL Predictions | Dylan Skinner",
		description:
			"Live NHL game predictions powered by a machine learning model built by Dylan Skinner.",
	});
	return (
		<Alert variant="destructive">
			<AlertTriangle />
			<AlertTitle>Live dashboard unavailable</AlertTitle>
			<AlertDescription>
				Supabase credentials are not configured for this deployment, so live NHL
				data cannot be loaded. The rest of the site works normally.
			</AlertDescription>
		</Alert>
	);
}

export function LiveNhl() {
	return (
		<div className="space-y-12 pb-24">
			<header className="space-y-6">
				<div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
					<div className="space-y-4">
						<h1 className="animate-in fade-in slide-in-from-bottom-2 font-serif text-4xl italic leading-[0.95] tracking-tight duration-500 sm:text-6xl md:text-7xl">
							NHL Live Predictor
						</h1>
						<p className="max-w-3xl text-lg font-light italic leading-relaxed text-muted-foreground sm:text-xl">
							A real-time NHL win-probability engine: an XGBoost model trained
							on play-by-play game states, running in a container on my home
							server and updating during every game.
						</p>
					</div>
					<Button asChild variant="link" className="shrink-0 px-0">
						<Link to="/projects/nhl-predictor">
							<BookOpen />
							Read the Original Project
						</Link>
					</Button>
				</div>
				<Separator />
			</header>

			<section className="w-full">
				{isSupabaseConfigured() ? (
					<LiveNhlDashboard />
				) : (
					<DashboardUnavailable />
				)}
			</section>

			<footer className="flex flex-col items-stretch justify-between gap-8 border-t pt-12 md:flex-row">
				<Button asChild variant="ghost" className="self-center">
					<Link to="/projects">
						<ArrowLeft />
						Back to Projects
					</Link>
				</Button>

				<Card className="max-w-2xl flex-1">
					<CardHeader>
						<CardTitle>Where this started</CardTitle>
						<CardDescription className="max-w-md">
							This began as a class project in which three friends and I
							compared a Bayesian network, XGBoost and an MCMC game simulator.
							The live version is a rebuild on a single XGBoost model.
						</CardDescription>
						<CardAction>
							<Button asChild>
								<Link to="/projects/nhl-predictor">
									Read the Original Project
									<ArrowRight />
								</Link>
							</Button>
						</CardAction>
					</CardHeader>
				</Card>
			</footer>
		</div>
	);
}
