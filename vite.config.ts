import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { parse } from "yaml";

const rootDir = fileURLToPath(new URL(".", import.meta.url));

const FRONTMATTER_REGEX = /^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/;

// Parses frontmatter for every markdown file at build time so pages can
// render titles/dates/descriptions without shipping the (much larger)
// markdown bodies in an eager chunk. Bodies are loaded on demand through a
// lazy import.meta.glob in src/lib/content.ts, whose keys match the
// `path` field emitted here.
function readContentIndex(dir: string, globPrefix: string) {
	return readdirSync(dir)
		.filter((file) => file.endsWith(".md"))
		.sort()
		.map((file) => {
			const raw = readFileSync(resolve(dir, file), "utf-8");
			const match = raw.match(FRONTMATTER_REGEX);
			const data = match ? parse(match[1]) || {} : {};
			return { ...data, path: `${globPrefix}/${file}` };
		});
}

// Keep topic labels available even when the interactive map can't load.
// Only this small projection of the layout ships with the article index.
function readBlogIndex() {
	const { topics, docs } = JSON.parse(
		readFileSync(resolve(rootDir, "public/latent/layout.json"), "utf8"),
	) as {
		topics: { label: string }[];
		docs: { id: string; topic: number }[];
	};
	const byId = new Map(docs.map(({ id, topic }) => [id, topic]));
	return readContentIndex(
		resolve(rootDir, "src/content/blog"),
		"../content/blog",
	).map((post) => {
		const index = byId.get(`blog/${post.slug}`);
		return {
			...post,
			topic:
				index === undefined ? undefined : { index, label: topics[index].label },
			illustrated: existsSync(
				resolve(rootDir, "public/media/blog", post.slug, "illustration.svg"),
			),
		};
	});
}

function contentIndexPlugin(): Plugin {
	const virtualId = "virtual:content-index";
	const resolvedVirtualId = `\0${virtualId}`;

	return {
		name: "content-index",
		resolveId(id) {
			if (id === virtualId) return resolvedVirtualId;
		},
		load(id) {
			if (id !== resolvedVirtualId) return;
			const blogIndex = readBlogIndex();
			const projectIndex = readContentIndex(
				resolve(rootDir, "src/content/projects"),
				"../content/projects",
			);
			const talkIndex = readContentIndex(
				resolve(rootDir, "src/content/talks"),
				"../content/talks",
			);
			return [
				`export const blogIndex = ${JSON.stringify(blogIndex)};`,
				`export const projectIndex = ${JSON.stringify(projectIndex)};`,
				`export const talkIndex = ${JSON.stringify(talkIndex)};`,
			].join("\n");
		},
		handleHotUpdate({ file, server }) {
			if (
				(file.includes("/src/content/") && file.endsWith(".md")) ||
				file.endsWith("/public/latent/layout.json") ||
				file.endsWith("/illustration.svg")
			) {
				const mod = server.moduleGraph.getModuleById(resolvedVirtualId);
				if (mod) server.moduleGraph.invalidateModule(mod);
				// The changed content may not be in the module graph at all yet
				// (bodies load lazily), so tell the client to reload rather than
				// relying on Vite to propagate an update for it.
				server.ws.send({ type: "full-reload" });
				return [];
			}
		},
	};
}

const SITE_URL = "https://dylanskinner.dev";

const STATIC_ROUTES = [
	{ path: "/", priority: "1.0" },
	{ path: "/blog", priority: "0.8" },
	{ path: "/projects", priority: "0.8" },
	{ path: "/talks", priority: "0.8" },
	{ path: "/search", priority: "0.5" },
	{ path: "/live-nhl", priority: "0.5" },
	{ path: "/live-nhl/performance", priority: "0.5" },
];

function buildSitemapXml(
	blogIndex: { slug: string; date?: string }[],
	projectIndex: { slug: string; date?: string }[],
	talkIndex: { slug: string; date?: string }[],
) {
	const urls: { loc: string; lastmod?: string; priority: string }[] = [
		...STATIC_ROUTES.map(({ path, priority }) => ({
			loc: `${SITE_URL}${path}`,
			priority,
		})),
		...blogIndex.map((entry) => ({
			loc: `${SITE_URL}/blog/${entry.slug}`,
			lastmod: entry.date,
			priority: "0.6",
		})),
		...projectIndex.map((entry) => ({
			loc: `${SITE_URL}/projects/${entry.slug}`,
			lastmod: entry.date,
			priority: "0.6",
		})),
		...talkIndex.map((entry) => ({
			loc: `${SITE_URL}/talks/${entry.slug}`,
			lastmod: entry.date,
			priority: "0.6",
		})),
	];

	const body = urls
		.map(
			({ loc, lastmod, priority }) =>
				`  <url>\n    <loc>${loc}</loc>\n${
					lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : ""
				}    <priority>${priority}</priority>\n  </url>`,
		)
		.join("\n");

	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

const ROBOTS_TXT = `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;

// Emits sitemap.xml + robots.txt from the same content-directory scan the
// content-index plugin uses, so slugs/dates never drift between the two.
function sitemapPlugin(): Plugin {
	function readIndexes() {
		return {
			blogIndex: readContentIndex(
				resolve(rootDir, "src/content/blog"),
				"../content/blog",
			),
			projectIndex: readContentIndex(
				resolve(rootDir, "src/content/projects"),
				"../content/projects",
			),
			talkIndex: readContentIndex(
				resolve(rootDir, "src/content/talks"),
				"../content/talks",
			),
		};
	}

	return {
		name: "sitemap",
		generateBundle() {
			const { blogIndex, projectIndex, talkIndex } = readIndexes();
			this.emitFile({
				type: "asset",
				fileName: "sitemap.xml",
				source: buildSitemapXml(blogIndex, projectIndex, talkIndex),
			});
			this.emitFile({
				type: "asset",
				fileName: "robots.txt",
				source: ROBOTS_TXT,
			});
		},
		configureServer(server) {
			server.middlewares.use((req, res, next) => {
				if (req.url === "/sitemap.xml") {
					const { blogIndex, projectIndex, talkIndex } = readIndexes();
					res.setHeader("Content-Type", "application/xml");
					res.end(buildSitemapXml(blogIndex, projectIndex, talkIndex));
					return;
				}
				if (req.url === "/robots.txt") {
					res.setHeader("Content-Type", "text/plain");
					res.end(ROBOTS_TXT);
					return;
				}
				next();
			});
		},
	};
}

// The latent-space map in public/latent/ is generated from the markdown in
// src/content by `npm run embed` (scripts/latent/build_latent.py), which
// records a hash of every source file in manifest.json. If a post was added,
// removed or edited since, the map is out of date: warn in dev, fail the
// build. Set LATENT_SKIP_CHECK=1 to build anyway.
function latentFreshnessPlugin(): Plugin {
	function staleFiles(): string[] {
		const manifestPath = resolve(rootDir, "public/latent/manifest.json");
		if (!existsSync(manifestPath))
			return ["public/latent/manifest.json (missing)"];
		const recorded: Record<string, string> = JSON.parse(
			readFileSync(manifestPath, "utf-8"),
		).sources;
		const current: Record<string, string> = {};
		for (const kind of ["blog", "projects", "talks"]) {
			const dir = resolve(rootDir, "src/content", kind);
			for (const file of readdirSync(dir).filter((f) => f.endsWith(".md"))) {
				current[`src/content/${kind}/${file}`] = createHash("sha256")
					.update(readFileSync(resolve(dir, file)))
					.digest("hex");
			}
		}
		const changed = Object.keys(current).filter(
			(path) => recorded[path] !== current[path],
		);
		const removed = Object.keys(recorded).filter((path) => !(path in current));
		return [...changed, ...removed.map((path) => `${path} (removed)`)];
	}

	let isBuild = false;
	return {
		name: "latent-freshness",
		configResolved(config) {
			isBuild = config.command === "build";
		},
		buildStart() {
			if (process.env.LATENT_SKIP_CHECK) return;
			const stale = staleFiles();
			if (!stale.length) return;
			const message = `The latent-space map is out of date. Run \`npm run embed\`.\nChanged since the last embed:\n  ${stale.join("\n  ")}`;
			if (isBuild) this.error(message);
			else this.warn(message);
		},
	};
}

// https://vite.dev/config/
export default defineConfig({
	resolve: {
		alias: { "@": resolve(rootDir, "src") },
	},
	plugins: [
		react(),
		contentIndexPlugin(),
		sitemapPlugin(),
		latentFreshnessPlugin(),
	],
});
