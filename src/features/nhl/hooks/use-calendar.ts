import type { SupabaseClient } from "@supabase/supabase-js";
import { useQueries } from "@tanstack/react-query";
import { useState } from "react";
import { loadCalendar } from "@/features/nhl/api/games";
import { monthOf, monthStart } from "@/features/nhl/utils/calendar";
import { weekOf } from "@/features/nhl/utils/dates";

export function useCalendar(
	db: SupabaseClient | null,
	selected: string,
	enabled: boolean,
) {
	const [cursor, setCursor] = useState<string | null>(null);
	const days = cursor ? monthOf(cursor) : weekOf(selected);
	// Retain coverage for the selected slate while previewing another
	// month. A week straddling New Year's also needs just two small reads.
	const months = [...new Set([monthStart(selected), ...days.map(monthStart)])];
	const queries = useQueries({
		queries: months.map((month) => ({
			queryKey: ["nhl", "calendar", month],
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				loadCalendar(db as SupabaseClient, month, signal),
			enabled,
			retry: false,
			staleTime: 5 * 60_000,
			gcTime: 30 * 60_000,
		})),
	});
	function coverage(day: string) {
		const query = queries[months.indexOf(monthStart(day))];
		return {
			row: query.data?.[day],
			loading: query.isLoading,
			failed: query.isError,
		};
	}
	return {
		days,
		cursor,
		setCursor,
		coverage,
		refreshing: queries.some((q) => q.isFetching),
		refresh: () => {
			for (const query of queries) query.refetch();
		},
	};
}
