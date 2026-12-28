import { isSaved, type LabEntry } from "@/features/latent/utils/lab-entry";

// Browsers limit how often a history entry can be written, so typing reaches it
// a moment late. Back can come first, and the entry can't be written once the
// reader has left it. Until then the latest edits wait here, under the entry
// they belong to, and in the tab's own storage in case the page is reloaded.

const STORE = "latent-drafts";

let drafts: Map<string, LabEntry> | null = null;

function load() {
	if (drafts) return drafts;
	drafts = new Map();
	try {
		for (const [entry, draft] of JSON.parse(
			sessionStorage.getItem(STORE) ?? "[]",
		))
			drafts.set(entry, draft);
	} catch {
		// Storage may be disabled. Drafts still last until the page is left.
	}
	return drafts;
}

function store() {
	try {
		if (drafts?.size)
			sessionStorage.setItem(STORE, JSON.stringify([...drafts]));
		else sessionStorage.removeItem(STORE);
	} catch {
		// As above.
	}
}

// The path tells apart entries the browser made, which all have the same key.
const nameOf = (key: string, path: string) => `${key} ${path}`;

export function putDraft(key: string, path: string, entry: LabEntry) {
	load().set(nameOf(key, path), entry);
	store();
}

/** Forgets a draft, once the history entry itself holds it. */
export function dropDraft(key: string, path: string) {
	if (load().delete(nameOf(key, path))) store();
}

export const hasDraft = (key: string, path: string) =>
	load().has(nameOf(key, path));

/** The state to read an entry from: its own, or edits that never reached it. */
export function latestState(key: string, path: string, state: unknown) {
	// An entry without a state is a new visit, even if its key was used before.
	const draft = isSaved(state) && load().get(nameOf(key, path));
	return draft ? { latent: draft } : state;
}
