import {
	CalendarDays,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
} from "lucide-react";
import { type KeyboardEvent, useLayoutEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import type { useCalendar } from "@/features/nhl/hooks/use-calendar";
import { calendarStatus, gameCount } from "@/features/nhl/utils/calendar";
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
	listed: number;
	calendar: ReturnType<typeof useCalendar>;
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

export function DateStrip({
	listed,
	selectedDate,
	onSelectDate,
	calendar,
}: DateStripProps) {
	const { days, cursor, setCursor, coverage } = calendar;
	const active = cursor ?? selectedDate;
	const open = cursor !== null;
	const month = monthFormat.format(new Date(`${active}T12:00:00Z`));
	const offset = new Date(`${days[0]}T12:00:00Z`).getUTCDay();
	const today = nhlDate();
	const trigger = useRef<HTMLButtonElement>(null);
	const current = useRef<HTMLButtonElement>(null);
	const moving = useRef<string | null>(null);
	useLayoutEffect(() => {
		if (moving.current === active && current.current?.value === active) {
			current.current.focus({ preventScroll: true });
			if (open) current.current.scrollIntoView({ block: "nearest" });
			moving.current = null;
		}
	}, [active, open]);

	function choose(day: string) {
		if (day === selectedDate) setCursor(null);
		else onSelectDate(day);
	}
	function step(direction: number) {
		if (open) setCursor(shiftMonth(active, direction));
		else choose(shiftNhlDate(active, 7 * direction));
	}
	return (
		<fieldset
			className="min-w-0"
			onKeyDown={(event) => {
				if (open && event.key === "Escape") {
					event.preventDefault();
					setCursor(null);
					trigger.current?.focus();
				}
			}}
		>
			<legend className="sr-only">Game dates (Eastern time)</legend>
			<div className="mb-1 flex min-h-11 items-center justify-between">
				<button
					type="button"
					ref={trigger}
					className="flex min-h-11 items-center gap-1 rounded-md text-sm font-semibold tracking-tight hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
					aria-label={`Choose date, ${month}`}
					aria-expanded={open}
					onClick={() => {
						moving.current = open ? null : selectedDate;
						setCursor(open ? null : selectedDate);
					}}
				>
					<CalendarDays className="size-4 text-muted-foreground @max-[18rem]:hidden" />
					<span aria-live="polite" className="@max-[18rem]:hidden">
						{month}
					</span>
					<span className="@[18rem]:hidden">
						{month.slice(0, 3)} {active.slice(0, 4)}
					</span>
					<ChevronDown
						className={cn(
							"size-3.5 text-muted-foreground motion-safe:transition-transform",
							open && "rotate-180",
						)}
					/>
				</button>
				<div className="flex items-center">
					<button
						type="button"
						className="min-h-11 rounded-md px-1 text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring aria-disabled:text-muted-foreground"
						aria-disabled={today === selectedDate && !open}
						onClick={() => choose(today)}
					>
						Today
					</button>
					<Button
						variant="ghost"
						size="icon-lg"
						className="h-11 w-9 @sm:w-11"
						aria-label={open ? "Previous month" : "Previous week"}
						onClick={() => step(-1)}
					>
						<ChevronLeft />
					</Button>
					<Button
						variant="ghost"
						size="icon-lg"
						className="h-11 w-9 @sm:w-11"
						aria-label={open ? "Next month" : "Next week"}
						onClick={() => step(1)}
					>
						<ChevronRight />
					</Button>
				</div>
			</div>
			<div className="grid grid-cols-7 rounded-xl bg-muted p-1">
				{open &&
					weekdays.map((name) => (
						<span
							key={name}
							className="py-1 text-center text-xs text-muted-foreground"
						>
							{name}
						</span>
					))}
				{days.map((day, index) => {
					const { row, loading, failed } = coverage(day);
					const status = calendarStatus(row);
					const count = row?.game_count;
					const visible = day === selectedDate ? listed : 0;
					const known = status === "known" && !failed;
					const label =
						visible && (!count || visible > count)
							? `${visible} listed, total unconfirmed`
							: loading
								? "Loading schedule"
								: count == null
									? "Schedule unavailable"
									: gameCount(count) + (known ? "" : ", unconfirmed");
					const weekday = weekdays[(offset + index) % 7];
					return (
						<button
							type="button"
							key={day}
							value={day}
							ref={day === active ? current : undefined}
							style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
							tabIndex={day === active ? 0 : -1}
							aria-label={`${weekday}, ${dateLabel(day)}, ${label}`}
							title={label}
							aria-pressed={day === selectedDate}
							aria-current={day === today ? "date" : undefined}
							className={cn(
								"group flex min-w-0 touch-manipulation flex-col items-center justify-center rounded-lg font-medium tabular-nums hover:bg-accent focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-[current=date]:text-primary aria-pressed:aria-[current=date]:text-primary-foreground motion-safe:transition-colors",
								open
									? "min-h-11 text-sm"
									: "min-h-14 text-base @[18rem]:min-h-15",
							)}
							onKeyDown={(event) =>
								moveDate(event, day, (next) => {
									if (day === next) return;
									moving.current = next;
									if (open) setCursor(next);
									else choose(next);
								})
							}
							onClick={() => {
								moving.current = open ? day : null;
								choose(day);
							}}
						>
							{!open && (
								<span className="text-xs text-muted-foreground group-aria-[current=date]:underline group-aria-[current=date]:underline-offset-2 group-aria-pressed:text-inherit group-aria-[current=date]:text-inherit">
									{weekday}
								</span>
							)}
							<span
								className={cn(
									"font-semibold leading-tight",
									open &&
										"group-aria-[current=date]:underline group-aria-[current=date]:underline-offset-2",
								)}
							>
								{Number(day.slice(-2))}
							</span>
							<span
								aria-hidden="true"
								className={cn(
									"mt-1 size-1 rounded-full bg-current text-muted-foreground group-aria-pressed:text-inherit",
									!visible &&
										!count &&
										(known || loading ? "invisible" : "h-0.5 w-2 mb-px mt-1"),
								)}
							/>
						</button>
					);
				})}
			</div>
		</fieldset>
	);
}

export function NearbyGames({
	confirmed,
	search,
	onNavigate,
	selectedDate,
	availableDates,
}: {
	selectedDate: string;
	confirmed: boolean;
	availableDates: string[];
	search: string;
	onNavigate: (day: string) => void;
}) {
	const location = useLocation();
	const { previous, next } = nearbyDays(availableDates, selectedDate);
	return (
		<div
			className={cn(
				"text-center text-sm text-muted-foreground",
				confirmed && "py-5",
			)}
		>
			{confirmed && (
				<p role="status">No games scheduled for {dateLabel(selectedDate)}.</p>
			)}
			<div className="mt-2 flex flex-col items-center">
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
								className="inline-flex min-h-11 items-center gap-1 rounded-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
								to={{
									pathname: `/live-nhl/${day}`,
									search,
									hash: location.hash,
								}}
							>
								{i === 0 && <ChevronLeft className="size-4" />}
								{i === 0 ? "Previous" : "Next"} games · {dateLabel(day)}
								{i === 1 && <ChevronRight className="size-4" />}
							</Link>
						),
				)}
			</div>
		</div>
	);
}
