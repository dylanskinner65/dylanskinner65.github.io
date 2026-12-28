import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableRow,
} from "@/components/ui/table";
import { Calibration } from "@/features/nhl/performance/calibration";
import {
	Sample,
	ScoreCells,
	ScoreHeader,
	ScoresTable,
} from "@/features/nhl/performance/comparison";
import {
	type ForecastRow,
	type Horizon,
	loadForecasts,
	selectForecasts,
} from "@/features/nhl/performance/results";
import { getSupabase } from "@/lib/supabase";

export const selectStyle =
	"block h-10 w-full min-w-0 rounded-md border border-input bg-card px-2 text-sm text-foreground transition-colors hover:border-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:scheme-dark";

function ForecastCalibration({
	row,
	label,
}: {
	row: ForecastRow;
	label: string;
}) {
	const [sample, setSample] = useState("all");
	const samples = [
		{ id: "all", name: `${label} · all games`, bins: row.calibration },
	];
	if (
		row.horizon !== "closing" &&
		row.paired_model_calibration &&
		row.paired_closing_calibration
	) {
		samples.push(
			{
				id: "matched",
				name: `${label} · matched games`,
				bins: row.paired_model_calibration,
			},
			{
				id: "closing",
				name: "Closing · matched games",
				bins: row.paired_closing_calibration,
			},
		);
	}
	const current = samples.find((item) => item.id === sample) ?? samples[0];
	return (
		<div className="space-y-2">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h3 className="text-xl italic">Calibration</h3>
				{samples.length > 1 ? (
					<select
						aria-label="Calibration sample"
						className={`${selectStyle} sm:w-auto`}
						value={current.id}
						onChange={(event) => setSample(event.target.value)}
					>
						{samples.map((item) => (
							<option key={item.id} value={item.id}>
								{item.name}
							</option>
						))}
					</select>
				) : (
					<span className="text-sm">{current.name}</span>
				)}
			</div>
			<Calibration
				bins={current.bins}
				sampleLabel={`Calibration for ${current.name}`}
			/>
		</div>
	);
}

function ForecastResults({ rows }: { rows: ForecastRow[] }) {
	const [params] = useSearchParams();
	const { hash } = useLocation();
	const navigate = useNavigate();
	const requestedVersion = params.get("forecast_version") ?? undefined;
	const [horizon, setHorizon] = useState<Horizon>();
	const { versions, version, series, selected, unscored } = selectForecasts(
		rows,
		requestedVersion,
		horizon,
	);
	// The address holds the choice, so a reload, a shared link and Back all keep
	// it. setSearchParams would drop the fragment that leads to this report.
	function choose(next: string) {
		const search = new URLSearchParams(params);
		search.set("forecast_version", next);
		navigate({ search: search.toString(), hash });
	}
	const versionSelect = versions.length > 0 && (
		<label className="grid w-full min-w-0 gap-1.5 text-sm sm:w-auto">
			Forecast model version
			<select
				className={selectStyle}
				value={version}
				onChange={(event) => choose(event.target.value)}
			>
				{unscored && (
					<option value={version}>{version} (not in this report)</option>
				)}
				{versions.map((v) => (
					<option key={v}>{v}</option>
				))}
			</select>
		</label>
	);
	if (!version)
		return (
			<p className="max-w-[64ch] text-sm text-muted-foreground" role="status">
				No verified forecasts to score yet. Results appear as games finish with
				a recorded forecast and a matching scheduled start.
			</p>
		);
	const row = selected?.row;
	const label = selected?.label ?? "";
	return (
		<>
			<div className="flex flex-wrap items-end justify-between gap-4">
				{row ? (
					<div className="space-y-2">
						<p className="max-w-[64ch] text-sm leading-relaxed">
							Choose a forecast to compare it with closing on the same games. I
							count days by Eastern calendar date and include all recorded
							months for the version selected here.
						</p>
						{row.updated_at && (
							<p className="text-xs text-muted-foreground">
								Forecast history updated{" "}
								<time dateTime={row.updated_at} className="font-mono">
									{new Date(row.updated_at).toLocaleString("en-US", {
										timeZone: "UTC",
										month: "short",
										day: "numeric",
										year: "numeric",
										hour: "2-digit",
										minute: "2-digit",
										hourCycle: "h23",
									})}
								</time>{" "}
								UTC
							</p>
						)}
					</div>
				) : (
					<p
						className="max-w-[64ch] text-sm leading-relaxed wrap-anywhere"
						role="status"
					>
						This report has no results for {version}. It only covers forecasts
						at set times before a game. Each is scored after the game ends, if
						the scheduled start still matches the one saved with the forecast.
						The checkpoint report above counts games separately.
					</p>
				)}
				{versionSelect}
			</div>
			{selected && row && (
				<div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
					<div className="min-w-0">
						<h3 className="text-xl italic">All eligible games</h3>
						<fieldset className="min-w-0">
							<legend className="sr-only">
								Forecast time for comparison and calibration
							</legend>
							<Table
								aria-label={`Recorded accuracy and probability scores for ${version}`}
							>
								<ScoreHeader />
								<TableBody>
									{series.map(({ id, label, row }) => (
										<TableRow
											key={id}
											data-state={id === selected.id ? "selected" : undefined}
										>
											<TableHead
												scope="row"
												className="py-2 pr-1 pl-0 font-normal max-sm:text-xs"
											>
												{row ? (
													<label className="block cursor-pointer py-1">
														<span className="flex items-center gap-1.5">
															<input
																type="radio"
																name="forecast-horizon"
																checked={id === selected.id}
																onChange={() => setHorizon(id)}
																aria-label={label}
																className="size-4 accent-primary focus-visible:outline-ring dark:scheme-dark"
															/>
															{label}
														</span>
														<Sample n={row.model.n} compact />
													</label>
												) : (
													label
												)}
											</TableHead>
											{row ? (
												<ScoreCells scores={row.model} model />
											) : (
												<TableCell
													className="px-1 text-xs text-muted-foreground"
													colSpan={3}
												>
													No eligible games yet
												</TableCell>
											)}
										</TableRow>
									))}
								</TableBody>
							</Table>
						</fieldset>
						<p className="mt-3 max-w-[64ch] text-xs leading-relaxed text-muted-foreground">
							Accuracy runs from 0% to 100%, with a tick at 50%. Lines show 95%
							Wilson intervals. Higher accuracy and lower Brier scores and log
							loss are better. Samples below 30 games are limited.
						</p>
						<p className="mt-3 max-w-[64ch] text-sm leading-relaxed">
							I use only forecasts saved at the time. A missed day leaves a gap,
							so each row can cover different games. Pregame is the first daily
							setup prediction.
						</p>
					</div>
					<div className="min-w-0 space-y-8">
						<div className="space-y-2">
							<p className="sr-only" role="status">
								{version}, {label}. {row.model.n} eligible{" "}
								{row.model.n === 1 ? "game" : "games"}.
								{row.horizon !== "closing" &&
									(row.paired_model
										? ` ${row.paired_model.n} matched with closing.`
										: " No closing matches.")}
							</p>
							{row.horizon === "closing" ? (
								<p className="text-sm">
									Closing is the reference forecast for comparisons with earlier
									predictions from {version}.
								</p>
							) : row.paired_model && row.paired_closing ? (
								<>
									<ScoresTable
										model={row.paired_model}
										reference={row.paired_closing}
										modelLabel={label}
										label="Closing"
										title={`${label} vs. closing`}
									/>
									<p className="max-w-[64ch] text-xs leading-relaxed text-muted-foreground">
										Both rows use {version} on the same games.
									</p>
								</>
							) : (
								<p className="text-sm">
									{label} · No matching closing forecasts for these games from{" "}
									{version}.
								</p>
							)}
						</div>
						<ForecastCalibration row={row} label={label} />
					</div>
				</div>
			)}
		</>
	);
}

export function ForecastReport({
	checkpointsPending,
}: {
	checkpointsPending: boolean;
}) {
	const { data, isPending, isError, error, refetch, isFetching } = useQuery({
		queryKey: ["nhl", "forecast-performance"],
		queryFn: ({ signal }) => {
			const client = getSupabase();
			if (!client) throw new Error("Missing Supabase configuration");
			return loadForecasts(client, signal);
		},
		staleTime: 5 * 60_000,
		retry: false,
	});
	const title = useRef<HTMLHeadingElement>(null);
	// On direct links, the lazy route and the report above this anchor
	// can both finish after the browser has tried to follow the fragment.
	useEffect(() => {
		if (
			!checkpointsPending &&
			!isPending &&
			window.location.hash === "#before-puck-drop"
		) {
			document.getElementById("before-puck-drop")?.scrollIntoView();
			// Keep the next Tab with what the reader now sees.
			title.current?.focus({ preventScroll: true });
		}
	}, [checkpointsPending, isPending]);
	const missing =
		error &&
		"code" in error &&
		(error.code === "PGRST202" || error.code === "42883");
	return (
		<section
			id="before-puck-drop"
			className="scroll-mt-20 space-y-5 border-t pt-8"
			aria-labelledby="forecast-title"
		>
			<div className="space-y-2">
				<h2
					ref={title}
					id="forecast-title"
					tabIndex={-1}
					className="text-2xl italic"
				>
					Accuracy as game day approaches
				</h2>
				<p className="max-w-[64ch] text-sm leading-relaxed">
					I only count forecasts since I began recording each game’s scheduled
					start. That leaves out older pregame and closing picks included above.
					Closing also has a tighter window here. I use the first tracker
					prediction in the five minutes before the scheduled start.
				</p>
			</div>
			{isPending && (
				<p role="status" className="text-sm text-muted-foreground">
					Loading forecast history…
				</p>
			)}
			{isError && (
				<Alert>
					<AlertTitle>
						{missing
							? "Forecast history unavailable"
							: "Couldn’t load forecast history"}
					</AlertTitle>
					<AlertDescription>
						<p>
							{missing
								? "This deployment doesn’t have the forecast history function yet."
								: "The latest forecast results couldn’t be retrieved."}{" "}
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
							Retry forecast history
						</Button>
					</AlertDescription>
				</Alert>
			)}
			{data && <ForecastResults rows={data} />}
		</section>
	);
}
