/** Formats a content date (YYYY-MM-DD) without timezone drift. */
export function fmtDate(
	date: string,
	opts: Intl.DateTimeFormatOptions = {
		month: "short",
		day: "numeric",
		year: "numeric",
	},
) {
	return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", opts);
}
