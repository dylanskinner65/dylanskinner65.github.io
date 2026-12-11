import { useCallback, useEffect, useState } from "react";
import {
	type ContentType,
	cachedContentBody,
	loadContentBody,
} from "@/lib/content";

export interface ContentBodyState {
	/** Markdown body, or null while loading (or after a failed load). */
	content: string | null;
	/** True when the lazy body fetch rejected (offline, stale deploy, ...). */
	error: boolean;
	retry: () => void;
}

/**
 * Returns the markdown body for a post/project, loading it lazily.
 * Already-fetched bodies resolve synchronously from the module cache so
 * revisiting a page never flashes an empty article; failed fetches surface
 * as `error` with a `retry` instead of leaving the article blank forever.
 */
export function useContentBody(
	type: ContentType,
	slug: string | undefined,
): ContentBodyState {
	const key = `${type}:${slug ?? ""}`;
	const [loaded, setLoaded] = useState<{
		key: string;
		body?: string;
		error?: boolean;
	} | null>(null);
	const [attempt, setAttempt] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` is an intentional extra dependency — bumping it via retry() re-runs the fetch after a failure.
	useEffect(() => {
		if (!slug) return;
		let active = true;
		loadContentBody(type, slug).then(
			(body) => {
				if (active && body !== undefined) {
					setLoaded({ key: `${type}:${slug}`, body });
				}
			},
			() => {
				if (active) {
					setLoaded({ key: `${type}:${slug}`, error: true });
				}
			},
		);
		return () => {
			active = false;
		};
	}, [type, slug, attempt]);

	const retry = useCallback(() => {
		setLoaded(null);
		setAttempt((n) => n + 1);
	}, []);

	if (loaded?.key === key) {
		return {
			content: loaded.body ?? null,
			error: Boolean(loaded.error),
			retry,
		};
	}
	return {
		content: cachedContentBody(type, slug),
		error: false,
		retry,
	};
}
