import { AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
		<>
			<h1 className="mb-4 font-serif text-3xl italic sm:text-4xl">Live NHL</h1>
			<Alert variant="destructive">
				<AlertTriangle />
				<AlertTitle>Live dashboard unavailable</AlertTitle>
				<AlertDescription>
					Supabase credentials are not configured for this deployment, so live
					NHL data cannot be loaded. The rest of the site works normally.
				</AlertDescription>
			</Alert>
		</>
	);
}

export function LiveNhl() {
	return (
		<>
			{isSupabaseConfigured() ? <LiveNhlDashboard /> : <DashboardUnavailable />}
			<footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm leading-relaxed text-muted-foreground">
				<p className="max-w-prose">
					I trained an XGBoost model on NHL play-by-play data to estimate each
					team’s chance of winning. It runs on my home server and builds on{" "}
					<Link
						className="text-primary underline underline-offset-4"
						to="/projects/nhl-predictor"
					>
						our original NHL prediction project
					</Link>
					.
				</p>
				<Link
					className="text-primary underline underline-offset-4"
					to="/live-nhl/performance"
				>
					Model performance and methodology
				</Link>
			</footer>
		</>
	);
}
