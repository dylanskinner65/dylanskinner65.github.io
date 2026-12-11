import { nhlDate, shiftNhlDate } from "@/features/nhl/utils/links";

export const parseLocalDateString = (dateStr: string) => {
	const parts = dateStr.split("-");
	const year = parseInt(parts[0], 10);
	const month = parseInt(parts[1], 10) - 1;
	const day = parseInt(parts[2], 10);
	return new Date(year, month, day);
};

export const getDayInfo = (dateStr: string) => {
	const d = parseLocalDateString(dateStr);
	const today = nhlDate();
	const yesterday = shiftNhlDate(today, -1);
	const tomorrow = shiftNhlDate(today, 1);

	let dayName = d.toLocaleDateString([], { weekday: "short" }).toUpperCase();
	if (dateStr === today) {
		dayName = "TODAY";
	} else if (dateStr === yesterday) {
		dayName = "YESTERDAY";
	} else if (dateStr === tomorrow) {
		dayName = "TOMORROW";
	}

	return {
		dateStr,
		dayName,
		dayNum: d.getDate(),
		monthName: d.toLocaleDateString([], { month: "short" }).toUpperCase(),
	};
};
