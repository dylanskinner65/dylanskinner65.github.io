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
		<div className="w-full overflow-hidden mb-6 border-b border-foreground/5 pb-2">
			<div className="flex gap-3 overflow-x-auto pt-2 pb-2 px-2.5 scrollbar-thin select-none snap-x snap-mandatory">
				{Array.from(new Set([...availableDates, selectedDate]))
					.sort()
					.map((dateStr) => {
						const d = getDayInfo(dateStr);
						return (
							<button
								key={dateStr}
								type="button"
								onClick={() => onSelectDate(dateStr)}
								className={`flex flex-col items-center p-3 px-4 rounded-xl border shrink-0 w-24 snap-center transition-all cursor-pointer select-none outline-none ${
									selectedDate === dateStr
										? "bg-primary/15 border-primary text-primary scale-105"
										: "bg-foreground/[0.02] border-foreground/5 hover:bg-foreground/[0.04] text-foreground/60"
								}`}
							>
								<span className="text-xs font-semibold leading-none mb-1">
									{d.dayName}
								</span>
								<span className="text-lg font-semibold leading-none my-0.5">
									{d.dayNum}
								</span>
								<span className="text-xs font-bold text-muted-foreground leading-none">
									{d.monthName}
								</span>
							</button>
						);
					})}
			</div>
		</div>
	);
}
