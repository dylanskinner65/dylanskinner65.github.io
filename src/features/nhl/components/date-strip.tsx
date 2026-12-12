import { getDayInfo } from "@/features/nhl/utils/dates";

interface DateStripProps {
	availableDates: string[];
	selectedDate: string;
	onSelectDate: (dateStr: string) => void;
}

export function DateStrip({
	availableDates,
	selectedDate,
	onSelectDate,
}: DateStripProps) {
	return (
		<div className="flex snap-x gap-1 overflow-x-auto border-y py-2">
			{Array.from(new Set([...availableDates, selectedDate]))
				.sort()
				.map((dateStr) => {
					const d = getDayInfo(dateStr);
					return (
						<button
							type="button"
							key={dateStr}
							aria-pressed={selectedDate === dateStr}
							onClick={() => onSelectDate(dateStr)}
							className="min-h-10 shrink-0 snap-center rounded-md px-3 text-sm text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground"
						>
							{d.dayName}{" "}
							<time dateTime={dateStr}>
								{d.monthName} {d.dayNum}
							</time>
						</button>
					);
				})}
		</div>
	);
}
