/**
 * The search model ranks every page, so keep only the close neighbours. For
 * example, baseball scores .51 for the pitch predictor and .34 for the
 * unrelated NHL project.
 */
export function closeMatches<T extends { score: number }>(ranked: T[]): T[] {
	const floor = Math.max(0.38, (ranked[0]?.score ?? 0) * 0.8);
	return ranked.filter((hit) => hit.score >= floor);
}
