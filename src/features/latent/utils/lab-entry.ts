// What one history entry remembers about the writing map, and which part of it
// the address may show. No React and no browser, so Node can test it.

import type { LatentLayout } from "@/features/latent/api/data";

export interface LabEntry {
	/** What is in the search box. Private, unless `shared`. */
	query: string;
	/** The search came from a shared link, so it is already in the address. */
	shared: boolean;
	/** A topic's id. Ids, unlike indices, survive a rebuild of the map. */
	topic: string | null;
	/** The id of the open section, such as "blog/ppo#conclusion". */
	section: string | null;
	/** Whether the reader chose that section, not a result naming only a post. */
	named: boolean;
	/** The titles unfolded in the index, by id. */
	expanded: string[];
	/** What takes the focus on return: a section's row, or the search box. */
	focus: string | null;
	/** The list this section was opened from is one step back. */
	pushed: boolean;
}

export const LAB = "/lab/latent";
/** The `focus` of an entry the reader left from the search box. */
export const SEARCH_BOX = "search box";

export const EMPTY: LabEntry = {
	query: "",
	shared: false,
	topic: null,
	section: null,
	named: true,
	expanded: [],
	focus: null,
	pushed: false,
};

/** The state of a history entry. Nothing else on the site uses this name. */
export const entryState = (entry: LabEntry) => ({ latent: entry });

const address = (params: Record<string, string | null>) => {
	const set = Object.entries(params).filter((p): p is [string, string] =>
		Boolean(p[1]),
	);
	return set.length ? `${LAB}?${new URLSearchParams(set)}` : LAB;
};

/** The address of an entry. A search the reader typed is never part of it. */
export const labPath = ({ topic, section, query, shared }: LabEntry) =>
	address({ topic, section, q: shared ? query : null });

/** A link to a search, for a reader who chose to share it. */
export const searchLink = (query: string) =>
	address({ q: query.trim().replace(/\s+/g, " ") });

/** A link to a section, without the search that found it. */
export const sectionLink = (section: string) => address({ section });

const text = (value: unknown) => (typeof value === "string" ? value : null);

/** What an entry's state holds, or null if the map never wrote to it. */
function savedEntry(state: unknown): LabEntry | null {
	const saved = (state as { latent?: Partial<LabEntry> } | null)?.latent;
	if (!saved || typeof saved !== "object") return null;
	// An older version of the site may have written this.
	return {
		query: text(saved.query) ?? "",
		shared: false,
		topic: text(saved.topic),
		section: text(saved.section),
		named: saved.named !== false,
		expanded: Array.isArray(saved.expanded)
			? saved.expanded.filter((id) => typeof id === "string")
			: [],
		focus: text(saved.focus),
		pushed: saved.pushed === true,
	};
}

export const isSaved = (state: unknown) => savedEntry(state) !== null;

/**
 * An entry from its address and its state. The address wins, as a reader can
 * edit it. The home page has no address of its own for the map: pass null.
 */
export function readEntry(search: string | null, state: unknown): LabEntry {
	const saved = savedEntry(state) ?? EMPTY;
	if (search === null) return saved;
	const params = new URLSearchParams(search);
	const query = params.get("q");
	return {
		...saved,
		query: query || saved.query,
		shared: Boolean(query),
		topic: params.get("topic") || null,
		section: params.get("section") || null,
	};
}

/** Where a section id leads on this map. `doc` is its post, if still here. */
export function findSection(layout: LatentLayout, id: string) {
	const chunk = layout.chunks.findIndex((c) => c.id === id);
	if (chunk >= 0) return { chunk, doc: layout.chunks[chunk].doc };
	const post = id.split("#")[0];
	const doc = layout.docs.findIndex((d) => d.id === post);
	return { chunk: null, doc: doc < 0 ? null : doc };
}

/**
 * Opening a section. From the list it adds a step, and `list` is the entry left
 * behind. From another section (`open`) it takes that one's place, so that one
 * step back is always the list.
 */
export function openSection(
	entry: LabEntry,
	open: boolean,
	section: string,
	named: boolean,
	focus: string | null,
): { list: LabEntry | null; next: LabEntry } {
	if (open)
		return { list: null, next: { ...entry, section, named, focus: null } };
	// A section that is no longer on the map isn't worth coming back to.
	const list = { ...entry, section: null, pushed: false, focus };
	return {
		list,
		next: { ...list, section, named, focus: null, pushed: true },
	};
}

/** Closing a section: null to go back a step, or the entry to put here. */
export function closeSection(
	entry: LabEntry,
	hasHistory: boolean,
): LabEntry | null {
	if (entry.pushed && hasHistory) return null;
	return { ...entry, section: null, pushed: false, focus: null };
}
