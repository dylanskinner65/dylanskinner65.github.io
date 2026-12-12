import { ChevronLeft, ChevronRight } from "lucide-react";
import { type Ref, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { dateLabel, nearbyDays } from "@/features/nhl/utils/dates";
import { isNhlDate, nhlDate, shiftNhlDate } from "@/features/nhl/utils/links";

interface DateStripProps {
	calendar: Ref<HTMLInputElement>;
	selectedDate: string;
	onSelectDate: (dateStr: string) => void;
}

export function DateStrip({
	calendar,
	selectedDate,
	onSelectDate,
}: DateStripProps) {
	const today = nhlDate();
	// Native date fields emit a change for each digit, including partial years.
	// Apply calendar picks directly, and commit typed dates on Enter or blur.
	const [draft, setDraft] = useState<string | null>(null);
	function commit(value: string) {
		setDraft(null);
		if (value !== selectedDate && isNhlDate(value)) onSelectDate(value);
	}
	return (
		<div className="flex min-w-0 items-center justify-between sm:justify-center sm:gap-1">
			<Button
				variant="ghost"
				size="icon-lg"
				aria-label="Previous day"
				onClick={() => onSelectDate(shiftNhlDate(selectedDate, -1))}
			>
				<ChevronLeft />
			</Button>
			<input
				ref={calendar}
				type="date"
				aria-label="Game date (Eastern time)"
				value={draft ?? selectedDate}
				className="h-10 min-w-0 rounded-md border border-input bg-card px-2 font-mono text-sm focus-visible:outline-2 focus-visible:outline-ring dark:scheme-dark"
				onKeyDown={(event) => {
					const { key, currentTarget } = event;
					if (/^\d$/.test(key) || key === "Backspace" || key === "Delete")
						setDraft(currentTarget.value);
					if (key === "Enter") commit(currentTarget.value);
					if (key === "Escape") {
						// Cancelling a typed date must not clear a pinned play.
						event.stopPropagation();
						setDraft(null);
					}
				}}
				onChange={({ currentTarget }) => {
					if (draft === null) commit(currentTarget.value);
					else setDraft(currentTarget.value);
				}}
				onBlur={({ currentTarget }) => {
					if (draft !== null) commit(currentTarget.value);
				}}
			/>
			<Button
				variant="ghost"
				size="icon-lg"
				aria-label="Next day"
				onClick={() => onSelectDate(shiftNhlDate(selectedDate, 1))}
			>
				<ChevronRight />
			</Button>
			<Button
				variant="link"
				size="sm"
				aria-disabled={selectedDate === today}
				className="aria-disabled:opacity-50 aria-disabled:hover:no-underline"
				onClick={() => {
					if (selectedDate !== today) onSelectDate(today);
				}}
			>
				Today
			</Button>
		</div>
	);
}

export function EmptyDay({
	search,
	onNavigate,
	selectedDate,
	availableDates,
}: {
	selectedDate: string;
	availableDates: string[];
	search: string;
	onNavigate: (day: string) => void;
}) {
	const location = useLocation();
	const { previous, next } = nearbyDays(availableDates, selectedDate);
	return (
		<div className="mb-4 text-sm">
			<p role="status">No games scheduled for {dateLabel(selectedDate)}.</p>
			<div className="flex flex-wrap gap-x-6">
				{[previous, next].map(
					(day, i) =>
						day && (
							<Link
								key={day}
								onClick={(event) => {
									if (
										event.button === 0 &&
										!event.metaKey &&
										!event.ctrlKey &&
										!event.shiftKey &&
										!event.altKey
									) {
										event.preventDefault();
										onNavigate(day);
									}
								}}
								className="inline-flex min-h-10 items-center text-primary underline underline-offset-4"
								to={{
									pathname: `/live-nhl/${day}`,
									search,
									hash: location.hash,
								}}
							>
								{i === 0 ? "Previous" : "Next"} games · {dateLabel(day)}
							</Link>
						),
				)}
			</div>
		</div>
	);
}
