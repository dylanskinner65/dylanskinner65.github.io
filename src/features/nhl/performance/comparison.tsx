import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	limited,
	monthLabel,
	type PerformanceRow,
	percent,
	type Scores,
} from "@/features/nhl/performance/results";
import { cn } from "@/lib/utils";

export function Sample({
	n,
	compact = false,
}: {
	n: number;
	compact?: boolean;
}) {
	return (
		<span
			className={cn(
				"text-muted-foreground",
				compact ? "text-xs sm:text-sm" : "text-sm",
			)}
		>
			<span className="font-mono">{n.toLocaleString("en-US")}</span>{" "}
			{n === 1 ? "game" : "games"}
			{limited(n) &&
				(compact ? (
					<span className="block">Limited</span>
				) : (
					" · Limited sample"
				))}
		</span>
	);
}

function Accuracy({ scores, model }: { scores: Scores; model: boolean }) {
	return (
		<div className="space-y-1">
			<div className="flex flex-wrap items-baseline justify-between gap-x-2 font-mono text-xs">
				<span className={cn("text-sm", model && "text-primary")}>
					{percent(scores.accuracy)}
				</span>
				<span className="text-muted-foreground">
					<span className="sr-only">95% Wilson interval </span>
					{percent(scores.accuracy_low)}–{percent(scores.accuracy_high)}
				</span>
			</div>
			<div
				aria-hidden="true"
				className={cn(
					"relative mx-1 h-3",
					model ? "text-primary" : "text-foreground",
				)}
			>
				<div className="absolute inset-x-0 top-1/2 border-t border-input" />
				<div className="absolute inset-y-0 left-1/2 border-l border-muted-foreground" />
				<div
					className="absolute top-1/2 h-2 -translate-y-1/2 border-x border-current"
					style={{
						left: percent(scores.accuracy_low),
						right: percent(1 - scores.accuracy_high),
					}}
				>
					<div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t-2 border-current" />
				</div>
				<div
					className={cn(
						"absolute top-1/2 size-1.5 -translate-1/2 sm:size-2 bg-current",
						model && "rounded-full",
					)}
					style={{ left: percent(scores.accuracy) }}
				/>
			</div>
		</div>
	);
}

export function ScoreHeader() {
	return (
		<TableHeader>
			<TableRow className="*:text-xs *:font-normal *:text-muted-foreground">
				<TableHead className="pl-0">Forecast</TableHead>
				<TableHead className="px-1">Accuracy</TableHead>
				<TableHead className="px-1 text-right">Brier</TableHead>
				<TableHead className="pr-0 pl-1 text-right">Log loss</TableHead>
			</TableRow>
		</TableHeader>
	);
}

export function ScoreCells({
	scores,
	model,
}: {
	scores: Scores;
	model: boolean;
}) {
	return (
		<>
			<TableCell className="w-1/2 px-1 py-3 whitespace-normal">
				<Accuracy scores={scores} model={model} />
			</TableCell>
			<TableCell className="px-1 text-right font-mono text-xs sm:text-sm">
				{scores.brier.toFixed(3)}
			</TableCell>
			<TableCell className="pr-0 pl-1 text-right font-mono text-xs sm:text-sm">
				{scores.log_loss.toFixed(3)}
			</TableCell>
		</>
	);
}

function ScoreRow({
	label,
	scores,
	model = false,
}: {
	label: string;
	scores: Scores;
	model?: boolean;
}) {
	return (
		<TableRow>
			<TableHead
				scope="row"
				className="w-1/5 py-3 pl-0 font-normal max-sm:text-xs"
			>
				{label}
			</TableHead>
			<ScoreCells scores={scores} model={model} />
		</TableRow>
	);
}

export function ScoresTable({
	modelLabel = "Model",
	model,
	reference,
	label,
	title,
}: {
	modelLabel?: string;
	model: Scores;
	reference: Scores;
	label: string;
	title: string;
}) {
	return (
		<section>
			<div className="flex flex-wrap items-baseline justify-between gap-x-2">
				<h3 className="text-xl italic">{title}</h3>
				<Sample n={model.n} />
			</div>
			<Table aria-label={title}>
				<ScoreHeader />
				<TableBody>
					<ScoreRow label={modelLabel} scores={model} model />
					<ScoreRow label={label} scores={reference} />
				</TableBody>
			</Table>
		</section>
	);
}

export function Comparison({ row }: { row: PerformanceRow }) {
	return (
		<section className="min-w-0 space-y-6">
			<div className="space-y-2">
				<h2 className="text-2xl italic">Forecast comparison</h2>
				<p className="max-w-[64ch] text-sm leading-relaxed">
					Higher accuracy means more correct picks. Lower Brier scores and log
					loss mean better probabilities.
				</p>
			</div>
			<ScoresTable
				title="All eligible games"
				label="Baseline"
				model={row.model}
				reference={row.baseline}
			/>
			{(row.checkpoint === "pregame" || row.checkpoint === "closing") &&
				(row.paired_model && row.bookmaker ? (
					<ScoresTable
						title="Games with matched odds"
						label="Bookmaker"
						model={row.paired_model}
						reference={row.bookmaker}
					/>
				) : (
					<p className="border-t pt-4 text-sm text-muted-foreground">
						None of these games had matching bookmaker odds at this checkpoint.
					</p>
				))}
			<p className="max-w-[64ch] text-xs leading-relaxed text-muted-foreground">
				Accuracy runs from 0% to 100%. The center tick marks 50%. Lines show 95%
				Wilson intervals. Samples under 30 games are limited.
			</p>
		</section>
	);
}

export function MonthlyTrend({
	rows,
	month,
}: {
	rows: PerformanceRow[];
	month: string;
}) {
	return (
		<section className="space-y-3 border-t pt-8">
			<h2 className="text-2xl italic">Month by month</h2>
			<p className="max-w-[64ch] text-sm leading-relaxed">
				Each row compares model and baseline accuracy on the same games at this
				checkpoint. I show every month with eligible games for this version.
			</p>
			{rows.length ? (
				<Table aria-label="Monthly accuracy and 95% Wilson intervals">
					<TableHeader>
						<TableRow className="*:font-normal *:text-muted-foreground">
							<TableHead className="pl-0">Month</TableHead>
							<TableHead className="px-1 sm:w-2/5 sm:px-4">Model</TableHead>
							<TableHead className="pr-0 pl-1 sm:w-2/5 sm:pl-4">
								Baseline
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{rows.map((row) => (
							<TableRow
								key={row.month}
								data-state={row.month === month ? "selected" : undefined}
								aria-current={row.month === month ? "true" : undefined}
							>
								<TableHead
									scope="row"
									className="w-20 py-3 pl-0 text-xs font-normal sm:w-auto sm:text-sm"
								>
									<time className="font-mono" dateTime={row.month}>
										{monthLabel(row.month)}
									</time>
									<div>
										<Sample n={row.model.n} compact />
									</div>
								</TableHead>
								<TableCell className="px-1 py-3 whitespace-normal sm:px-4">
									<Accuracy scores={row.model} model />
								</TableCell>
								<TableCell className="py-3 pr-0 pl-1 whitespace-normal sm:pl-4">
									<Accuracy scores={row.baseline} model={false} />
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			) : (
				<p className="text-sm text-muted-foreground">
					No monthly results yet for this checkpoint.
				</p>
			)}
		</section>
	);
}
