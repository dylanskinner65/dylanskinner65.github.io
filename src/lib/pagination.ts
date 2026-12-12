/** Keep the list and each article's return link in the same date order. */
export function paginate<T extends { date: string; slug: string }>(
	entries: T[],
	perPage: number,
) {
	const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));
	const pages = Math.max(1, Math.ceil(sorted.length / perPage));
	return {
		total: sorted.length,
		pages,
		pageNumber(value: string | null) {
			return value && /^\d+$/.test(value)
				? Math.max(1, Math.min(Number(value), pages))
				: 1;
		},
		items(page: number) {
			return sorted.slice((page - 1) * perPage, page * perPage);
		},
		pageOf(slug: string) {
			const index = sorted.findIndex((entry) => entry.slug === slug);
			return index < 0 ? 1 : Math.floor(index / perPage) + 1;
		},
	};
}

export function pageSearch(page: number, search = "") {
	const params = new URLSearchParams(search);
	if (page === 1) params.delete("page");
	else params.set("page", String(page));
	const query = params.toString();
	return query ? `?${query}` : "";
}
