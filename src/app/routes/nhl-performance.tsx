import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Calibration } from "@/features/nhl/performance/calibration";
import {
	Comparison,
	MonthlyTrend,
} from "@/features/nhl/performance/comparison";
import {
	ForecastReport,
	selectStyle,
} from "@/features/nhl/performance/forecast";
import { Methodology } from "@/features/nhl/performance/methodology";
import {
	checkpoints,
	loadPerformance,
	monthLabel,
	type PerformanceRow,
	selectResults,
} from "@/features/nhl/performance/results";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import { PageHeader } from "@/registry/page-header";

function Results({ rows }: { rows: PerformanceRow[] }) {
	const [params, setParams] = useSearchParams();
	const {
		version,
		versions,
		available,
		firstAvailable,
		month,
		months,
		checkpoint,
		selected,
		trend,
		invalid,
		unscored,
	} = selectResults(rows, params);

	function changeFilter(changes: Record<string, string>) {
		const next = new URLSearchParams(params);
		for (const [key, value] of Object.entries({
			version,
			checkpoint: checkpoint.id,
			month,
			...changes,
		})) {
			next.set(key, value);
		}
		setParams(next);
	}

	// The report below has its own version, so leave that alone.
	function showAvailable() {
		const next = new URLSearchParams(params);
		for (const key of ["version", "checkpoint", "month"]) next.delete(key);
		setParams(next);
	}

	if (invalid)
		return (
			<Empty>
				<EmptyHeader>
					<EmptyTitle>
						{unscored
							? "No checkpoint results for this version"
							: "Selection unavailable"}
					</EmptyTitle>
					<EmptyDescription className="wrap-anywhere">
						{unscored
							? `This report has no published results for ${version}. The game-day report below counts games separately.`
							: "This link includes a version, month or checkpoint outside the published results."}
					</EmptyDescription>
				</EmptyHeader>
				<Button variant="outline" onClick={showAvailable}>
					Show available results
				</Button>
			</Empty>
		);

	return (
		<div className="space-y-10">
			<div className="space-y-3">
				<div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3 lg:grid-cols-[15rem_10rem_11rem_1fr]">
					<label className="col-span-2 grid gap-1.5 text-sm sm:col-span-1">
						Checkpoint
						<select
							className={selectStyle}
							value={checkpoint.id}
							onChange={(e) => changeFilter({ checkpoint: e.target.value })}
						>
							{checkpoints.map((c) => (
								<option value={c.id} key={c.id}>
									{c.label}
									{!available.has(c.id) && " (no data)"}
								</option>
							))}
						</select>
					</label>
					<label className="grid min-w-0 gap-1.5 text-sm">
						Model version
						<select
							className={selectStyle}
							value={version}
							onChange={(e) =>
								changeFilter({ version: e.target.value, month: "all" })
							}
						>
							{versions.map((v) => (
								<option key={v}>{v}</option>
							))}
						</select>
					</label>
					<label className="grid min-w-0 gap-1.5 text-sm">
						Month (UTC)
						<select
							className={selectStyle}
							value={month}
							onChange={(e) => changeFilter({ month: e.target.value })}
						>
							{["all", ...months].map((m) => (
								<option key={m} value={m}>
									{monthLabel(m)}
								</option>
							))}
						</select>
					</label>
					{selected && (
						<p className="col-span-2 text-xs text-muted-foreground sm:col-span-3 lg:col-span-1 lg:pb-3 lg:text-right">
							Updated{" "}
							<time dateTime={selected.updated_at} className="font-mono">
								{new Date(selected.updated_at).toLocaleDateString("en-US", {
									timeZone: "UTC",
									month: "short",
									day: "numeric",
									year: "numeric",
								})}
							</time>{" "}
							UTC
						</p>
					)}
				</div>
				<p className="text-sm text-muted-foreground" aria-live="polite">
					{checkpoint.detail}
					<span className="sr-only">
						{" "}
						{version}, {monthLabel(month)}. {selected?.model.n ?? 0} eligible
						games.
					</span>
				</p>
			</div>
			{selected ? (
				<div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
					<Comparison row={selected} />
					<Calibration bins={selected.calibration} />
				</div>
			) : (
				<Empty>
					<EmptyHeader>
						<EmptyTitle>No eligible games</EmptyTitle>
						<EmptyDescription className="wrap-anywhere">
							No verified predictions from {version} match this checkpoint and
							month. Try another checkpoint, month or model version.
						</EmptyDescription>
					</EmptyHeader>
					{firstAvailable && (
						<Button
							variant="outline"
							onClick={() => changeFilter({ checkpoint: firstAvailable.id })}
						>
							Show results for this version
						</Button>
					)}
				</Empty>
			)}
			{(selected || trend.length > 0) && (
				<MonthlyTrend rows={trend} month={month} />
			)}
		</div>
	);
}

function Reports() {
	const checkpointQuery = useQuery({
		queryKey: ["nhl", "performance"],
		queryFn: ({ signal }) => {
			const client = getSupabase();
			if (!client) throw new Error("Missing Supabase configuration");
			return loadPerformance(client, signal);
		},
		staleTime: 5 * 60_000,
		retry: false,
	});
	return (
		<>
			<CheckpointReport query={checkpointQuery} />
			<ForecastReport checkpointsPending={checkpointQuery.isPending} />
		</>
	);
}

function CheckpointReport({
	query,
}: {
	query: UseQueryResult<PerformanceRow[]>;
}) {
	const { data, isPending, isError, refetch, isFetching, error } = query;
	const [params] = useSearchParams();
	const asked = params.get("version")?.trim();
	if (isPending)
		return (
			<div className="space-y-4" aria-busy="true">
				<p className="text-sm text-muted-foreground" role="status">
					Loading performance results…
				</p>
				<Skeleton className="h-10 max-w-xl motion-reduce:animate-none" />
				<Skeleton className="h-64 motion-reduce:animate-none" />
			</div>
		);
	const missing =
		error &&
		"code" in error &&
		(error.code === "PGRST205" || error.code === "42P01");
	return (
		<>
			{isError && (
				<Alert>
					<AlertTitle>
						{missing ? "Performance data unavailable" : "Couldn’t load results"}
					</AlertTitle>
					<AlertDescription>
						<p>
							{missing
								? "The performance table is missing from this deployment."
								: "The latest results couldn’t be retrieved. Try again in a moment."}{" "}
							{data && "Showing the last saved results."}
						</p>
						<Button
							variant="outline"
							size="sm"
							className="mt-2"
							disabled={isFetching}
							onClick={() => refetch()}
						>
							<RefreshCw />
							Retry
						</Button>
					</AlertDescription>
				</Alert>
			)}
			{data &&
				(data.length ? (
					<Results rows={data} />
				) : (
					<Empty>
						<EmptyHeader>
							<EmptyTitle>No checkpoint results yet</EmptyTitle>
							<EmptyDescription>
								{asked &&
									`This report has nothing for ${asked} or any other version. `}
								Results appear after the nightly update finds a finished game
								with a verified live prediction.
							</EmptyDescription>
						</EmptyHeader>
					</Empty>
				))}
		</>
	);
}

export function NhlPerformance() {
	useDocumentMeta({
		title: "NHL model performance | Dylan Skinner",
		description:
			"Accuracy and calibration of my NHL forecasts from 30 days out through the final minutes, with matched comparisons and monthly results.",
	});
	return (
		<div className="space-y-8">
			<PageHeader title="NHL model performance">
				<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
					<p className="max-w-[64ch] text-base leading-relaxed">
						I check my win probabilities against the final result at five game
						checkpoints. Results refresh nightly. I also track{" "}
						<a
							className="text-primary underline underline-offset-4"
							href="#before-puck-drop"
						>
							accuracy as game day approaches
						</a>
						.
					</p>
					<Button asChild variant="muted-link" size="sm">
						<Link to="/live-nhl">
							<ArrowLeft />
							Live NHL
						</Link>
					</Button>
				</div>
			</PageHeader>
			{isSupabaseConfigured() ? (
				<Reports />
			) : (
				<Alert>
					<AlertTitle>Performance data unavailable</AlertTitle>
					<AlertDescription>
						The database connection isn’t configured for this deployment.
					</AlertDescription>
				</Alert>
			)}
			<Methodology />
		</div>
	);
}
