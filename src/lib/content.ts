import { blogIndex, projectIndex, talkIndex } from "virtual:content-index";
import { paginate } from "@/lib/pagination";

// Frontmatter metadata comes from the build-time index (virtual:content-index,
// see vite.config.ts) so lists render synchronously. The markdown bodies stay
// out of the eager bundle: these lazy globs fetch them on demand, keyed by the
// same relative paths the index stores in each entry's `path` field.
const blogBodies = import.meta.glob<string>("../content/blog/*.md", {
	query: "?raw",
	import: "default",
});

const projectBodies = import.meta.glob<string>("../content/projects/*.md", {
	query: "?raw",
	import: "default",
});

const talkBodies = import.meta.glob<string>("../content/talks/*.md", {
	query: "?raw",
	import: "default",
});

export interface ContentMetadata {
	slug: string;
	title: string;
	date: string;
	description: string;
	category: string;
	/** Blog only. The map's topic and the presence of a matching line drawing. */
	topic?: { index: number; label: string };
	illustrated?: boolean;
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
}

export type ContentWithBody = ContentMetadata & { content: string };

const FRONTMATTER_REGEX = /^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/;

function stripFrontmatter(raw: string): string {
	const match = raw.match(FRONTMATTER_REGEX);
	return match ? match[2] : raw;
}

const bodyCache = new Map<string, string>();

async function loadBody(
	entry: { path: string } | undefined,
	loaders: Record<string, () => Promise<string>>,
): Promise<string | undefined> {
	if (!entry) return undefined;
	const cached = bodyCache.get(entry.path);
	if (cached !== undefined) return cached;
	const loader = loaders[entry.path];
	if (!loader) return undefined;
	const body = stripFrontmatter(await loader());
	bodyCache.set(entry.path, body);
	return body;
}

export const blogPages = paginate(getAllPosts(), 10);
export const projectPages = paginate(getAllProjects(), 6);

// Blog Functions
export function getAllPosts(): ContentMetadata[] {
	return blogIndex;
}

export function getPostBySlug(slug: string): ContentMetadata | undefined {
	return blogIndex.find((p) => p.slug === slug);
}

export function loadPostBody(slug: string): Promise<string | undefined> {
	return loadBody(
		blogIndex.find((p) => p.slug === slug),
		blogBodies,
	);
}

export function loadAllPostsWithContent(): Promise<ContentWithBody[]> {
	return Promise.all(
		blogIndex.map(async (entry) => ({
			...entry,
			content: (await loadBody(entry, blogBodies)) ?? "",
		})),
	);
}

// Project Functions
export function getAllProjects(): ContentMetadata[] {
	return projectIndex;
}

export function getProjectBySlug(slug: string): ContentMetadata | undefined {
	return projectIndex.find((p) => p.slug === slug);
}

export function loadProjectBody(slug: string): Promise<string | undefined> {
	return loadBody(
		projectIndex.find((p) => p.slug === slug),
		projectBodies,
	);
}

export function loadAllProjectsWithContent(): Promise<ContentWithBody[]> {
	return Promise.all(
		projectIndex.map(async (entry) => ({
			...entry,
			content: (await loadBody(entry, projectBodies)) ?? "",
		})),
	);
}

// Talk Functions
export function getAllTalks(): ContentMetadata[] {
	return talkIndex;
}

export function getTalkBySlug(slug: string): ContentMetadata | undefined {
	return talkIndex.find((t) => t.slug === slug);
}

export function loadTalkBody(slug: string): Promise<string | undefined> {
	return loadBody(
		talkIndex.find((t) => t.slug === slug),
		talkBodies,
	);
}

export function loadAllTalksWithContent(): Promise<ContentWithBody[]> {
	return Promise.all(
		talkIndex.map(async (entry) => ({
			...entry,
			content: (await loadBody(entry, talkBodies)) ?? "",
		})),
	);
}

export type ContentType = "blog" | "project" | "talk";

/** Loads the markdown body for any content type. */
export function loadContentBody(
	type: ContentType,
	slug: string,
): Promise<string | undefined> {
	if (type === "blog") return loadPostBody(slug);
	if (type === "talk") return loadTalkBody(slug);
	return loadProjectBody(slug);
}

/** A body that has already been fetched, or null. Never triggers a fetch. */
export function cachedContentBody(
	type: ContentType,
	slug: string | undefined,
): string | null {
	const index =
		type === "blog" ? blogIndex : type === "talk" ? talkIndex : projectIndex;
	const entry = index.find((e) => e.slug === slug);
	return entry ? (bodyCache.get(entry.path) ?? null) : null;
}
