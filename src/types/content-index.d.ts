// Types for the virtual module emitted by the content-index plugin in
// vite.config.ts (metadata only, no Markdown bodies).
declare module "virtual:content-index" {
	type ContentIndexEntry = import("@/lib/content").ContentMetadata & {
		/** Key into the lazy import.meta.glob("../content/...") in src/lib/content.ts */
		path: string;
	};

	export const blogIndex: ContentIndexEntry[];
	export const projectIndex: ContentIndexEntry[];
	export const talkIndex: ContentIndexEntry[];
}
