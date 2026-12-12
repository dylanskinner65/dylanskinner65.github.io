import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { loadLayout, loadSearch } from "@/features/latent/api/data";
import { useKeywordIndex } from "@/features/search/hooks/use-search";

async function loadMeaningIndex() {
	const [engine, layout] = await Promise.all([loadSearch(), loadLayout()]);
	return (query: string) => {
		const hits = engine.search(query)?.docs ?? [];
		// Keep close neighbours only. For example, baseball scores .51 for
		// the pitch predictor and .34 for the unrelated NHL project.
		const floor = Math.max(0.38, (hits[0]?.score ?? 0) * 0.8);
		return hits
			.filter((hit) => hit.score >= floor)
			.map((hit) => layout.docs[hit.doc]);
	};
}

export function useSiteSearch(query: string, enabled = Boolean(query.trim())) {
	const term = query.trim();
	const keywords = useKeywordIndex(enabled);
	const meaning = useQuery({
		queryKey: ["meaning-index"],
		queryFn: loadMeaningIndex,
		enabled,
		staleTime: Infinity,
		retry: false,
	});
	const groups = useMemo(() => {
		if (!term) return [];
		const direct = keywords.data?.(term) ?? [];
		const seen = new Set(direct.map((hit) => hit.href));
		const related = (meaning.data?.(term) ?? []).filter(
			(hit) => !seen.has(hit.href),
		);
		return [
			{ label: "Keyword matches", hits: direct },
			{ label: "By meaning", hits: related },
		].filter((group) => group.hits.length);
	}, [term, keywords.data, meaning.data]);

	const count = groups.reduce((n, group) => n + group.hits.length, 0);
	const busy = Boolean(term) && (keywords.isPending || meaning.isPending);
	const failed = keywords.isError && meaning.isError;
	const status = !term
		? ""
		: busy
			? "Searching…"
			: failed
				? "Search is unavailable. Reload the page to try again."
				: !count && (keywords.isError || meaning.isError)
					? `${keywords.isError ? "Keyword" : "Meaning"} search is unavailable. No other matches found.`
					: count
						? `${count} ${count === 1 ? "result" : "results"}`
						: "No results found.";
	return { groups, count, busy, status };
}
