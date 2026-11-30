// Types for the virtual module emitted by the content-index plugin in
// vite.config.ts (frontmatter-only metadata, no markdown bodies).
declare module "virtual:content-index" {
	interface ContentIndexEntry {
		slug: string;
		title: string;
		date: string;
		description: string;
		category: string;
		quote?: string;
		quoteAuthor?: string;
		/** Projects: first-person summary (question, result, twist) for rows and cards. */
		summary?: string;
		/** Projects: headline result, shown as a highlighted chip. */
		result?: string;
		/** Projects: methods, shown as chips. */
		stack?: string[];
		/** Projects: path of a live version on this site, shown as a "Try it live" link. */
		live?: string;
		/** Talks only: where it was given. */
		venue?: string;
		/** Talks only: path to the standalone slide deck under /decks. */
		deck?: string;
		/** Talks only: path to a slides PDF under /public. */
		slides?: string;
		/** Key into the lazy import.meta.glob("../content/...") in src/hooks/useContent.ts */
		path: string;
	}

	export const blogIndex: ContentIndexEntry[];
	export const projectIndex: ContentIndexEntry[];
	export const talkIndex: ContentIndexEntry[];
}
