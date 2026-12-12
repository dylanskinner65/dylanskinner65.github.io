import {
	CalendarDays,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
} from "lucide-react";
import { Popover } from "radix-ui";
import { type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
	dateLabel,
	nearbyDays,
	shiftMonth,
	weekOf,
} from "@/features/nhl/utils/dates";
import { isNhlDate, nhlDate, shiftNhlDate } from "@/features/nhl/utils/links";
import { cn } from "@/lib/utils";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const monthFormat = new Intl.DateTimeFormat("en-US", {
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});

interface DateStripProps {
	selectedDate: string;
	onSelectDate: (dateStr: string) => void;
}

function moveDate(
	event: KeyboardEvent,
	day: string,
	move: (date: string) => void,
) {
	if (event.altKey || event.metaKey || event.ctrlKey) return;
	const shift: Record<string, number> = {
		ArrowLeft: -1,
		ArrowRight: 1,
		ArrowUp: -7,
		ArrowDown: 7,
	};
	const { key } = event;
	let next: string;
	if (Object.hasOwn(shift, key)) next = shiftNhlDate(day, shift[key]);
	else if (key === "Home" || key === "End")
		next = weekOf(day)[key === "Home" ? 0 : 6];
	else if (key === "PageUp" || key === "PageDown")
		next = shiftMonth(
			day,
			(key === "PageUp" ? -1 : 1) * (event.shiftKey ? 12 : 1),
		);
	else return;
	event.preventDefault();
	if (isNhlDate(next)) move(next);
}

const dateStyle =
	"rounded-lg text-sm font-medium tabular-nums hover:bg-accent focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-[current=date]:underline aria-[current=date]:decoration-2 aria-[current=date]:underline-offset-4";

function MonthCalendar({ selectedDate, onSelectDate }: DateStripProps) {
	const [cursor, setCursor] = useState(selectedDate);
	const current = useRef<HTMLButtonElement>(null);
	const focusDay = useRef(true);
	const today = nhlDate();
	const date = new Date(`${cursor}T12:00:00Z`);
	const month = monthFormat.format(date);
	date.setUTCDate(1);
	const offset = date.getUTCDay();
	date.setUTCMonth(date.getUTCMonth() + 1, 0);
	const days = Array.from(
		{ length: date.getUTCDate() },
		(_, index) => `${cursor.slice(0, 8)}${String(index + 1).padStart(2, "0")}`,
	);
	useLayoutEffect(() => {
		if (focusDay.current && current.current?.value === cursor)
			current.current.focus();
		focusDay.current = false;
	}, [cursor]);
	return (
		<Popover.Content
			align="start"
			sideOffset={4}
			collisionPadding={8}
			aria-label="Choose a game date (Eastern time)"
			className="z-50 w-80 max-w-[calc(100vw-1rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-xl border bg-popover p-2 text-popover-foreground"
			onOpenAutoFocus={(event) => {
				event.preventDefault();
				current.current?.focus();
			}}
			onEscapeKeyDown={(event) => event.stopPropagation()}
		>
			<div className="flex items-center justify-between">
				<Button
					size="icon-lg"
					variant="ghost"
					aria-label="Previous month"
					onClick={() => setCursor(shiftMonth(cursor, -1))}
				>
					<ChevronLeft />
				</Button>
				<span aria-live="polite" className="text-sm font-semibold">
					{month}
				</span>
				<Button
					size="icon-lg"
					variant="ghost"
					aria-label="Next month"
					onClick={() => setCursor(shiftMonth(cursor, 1))}
				>
					<ChevronRight />
				</Button>
			</div>
			<div className="grid grid-cols-7 text-center">
				{weekdays.map((name) => (
					<span key={name} className="py-2 text-xs text-muted-foreground">
						{name}
					</span>
				))}
				{days.map((day, index) => (
					<button
						key={day}
						type="button"
						value={day}
						ref={day === cursor ? current : undefined}
						style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
						tabIndex={day === cursor ? 0 : -1}
						aria-label={dateLabel(day)}
						aria-current={today === day ? "date" : undefined}
						aria-pressed={day === selectedDate}
						className={cn(dateStyle, "h-10")}
						onKeyDown={(event) =>
							moveDate(event, day, (next) => {
								focusDay.current = true;
								setCursor(next);
							})
						}
						onClick={() => onSelectDate(day)}
					>
						{index + 1}
					</button>
				))}
			</div>
		</Popover.Content>
	);
}

export function DateStrip({ selectedDate, onSelectDate }: DateStripProps) {
	const [open, setOpen] = useState(false);
	const today = nhlDate();
	const month = monthFormat.format(new Date(`${selectedDate}T12:00:00Z`));
	const active = useRef<HTMLButtonElement>(null);
	const moving = useRef(false);
	useLayoutEffect(() => {
		if (moving.current && active.current?.value === selectedDate)
			active.current.focus({ preventScroll: true });
		moving.current = false;
	}, [selectedDate]);

	return (
		<>
			<div className="mb-2 flex min-h-11 items-center justify-between">
				<Popover.Root open={open} onOpenChange={setOpen}>
					<Popover.Trigger
						className="flex min-h-11 items-center gap-1 rounded-md text-sm font-semibold tracking-tight hover:text-primary focus-visible:outline-2 focus-visible:outline-ring @sm:text-base"
						aria-label={`Choose date, ${month}`}
					>
						<CalendarDays className="size-4 text-muted-foreground @max-[18rem]:hidden" />
						<span className="@max-[18rem]:hidden">{month}</span>
						<span className="@[18rem]:hidden">
							{month.slice(0, 3)} {selectedDate.slice(0, 4)}
						</span>
						<ChevronDown className="size-3.5 text-muted-foreground" />
					</Popover.Trigger>
					<Popover.Portal>
						<MonthCalendar
							selectedDate={selectedDate}
							onSelectDate={(day) => {
								setOpen(false);
								onSelectDate(day);
							}}
						/>
					</Popover.Portal>
				</Popover.Root>
				<div className="flex items-center">
					<button
						type="button"
						className="min-h-11 rounded-md px-1 text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring aria-disabled:text-muted-foreground"
						aria-disabled={today === selectedDate}
						onClick={() => {
							if (today !== selectedDate) onSelectDate(today);
						}}
					>
						Today
					</button>
					<Button
						variant="ghost"
						size="icon-lg"
						className="h-11 w-9 @sm:w-11"
						aria-label="Previous week"
						onClick={() => onSelectDate(shiftNhlDate(selectedDate, -7))}
					>
						<ChevronLeft />
					</Button>
					<Button
						variant="ghost"
						size="icon-lg"
						className="h-11 w-9 @sm:w-11"
						aria-label="Next week"
						onClick={() => onSelectDate(shiftNhlDate(selectedDate, 7))}
					>
						<ChevronRight />
					</Button>
				</div>
			</div>
			<fieldset className="grid grid-cols-7 rounded-xl bg-muted p-1">
				<legend className="sr-only">Game dates (Eastern time)</legend>
				{weekOf(selectedDate).map((day, index) => (
					<button
						type="button"
						key={day}
						value={day}
						ref={day === selectedDate ? active : undefined}
						tabIndex={day === selectedDate ? 0 : -1}
						aria-label={`${weekdays[index]}, ${dateLabel(day)}`}
						aria-pressed={day === selectedDate}
						aria-current={day === today ? "date" : undefined}
						className={cn(
							dateStyle,
							"group flex min-h-14 aria-[current=date]:no-underline flex-col items-center justify-center gap-1 aria-[current=date]:text-primary aria-pressed:aria-[current=date]:text-primary-foreground",
						)}
						onKeyDown={(event) =>
							moveDate(event, day, (next) => {
								moving.current = next !== day;
								onSelectDate(next);
							})
						}
						onClick={() => onSelectDate(day)}
					>
						<span className="text-xs text-muted-foreground group-aria-[current=date]:underline group-aria-[current=date]:decoration-2 group-aria-[current=date]:underline-offset-2 group-aria-pressed:text-inherit group-aria-[current=date]:text-inherit">
							{weekdays[index]}
						</span>
						<span className="text-base font-semibold leading-tight">
							{Number(day.slice(-2))}
						</span>
					</button>
				))}
			</fieldset>
		</>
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
