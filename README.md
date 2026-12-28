# dylanskinner.dev

The code behind [dylanskinner.dev](https://dylanskinner.dev): writing, projects and talks on machine learning, optimization and knot theory, plus a live NHL win-probability dashboard and a latent-space map of everything on the site.

## Stack

- React 19 and TypeScript, built with Vite 8 as a single-page app. Routing is React Router 7, declared in one file (`src/app/router.tsx`).
- Tailwind CSS 4 with shadcn/ui primitives. The design system is documented in [`DESIGN.md`](DESIGN.md).
- Markdown content in `src/content/`, rendered with react-markdown, KaTeX and syntax highlighting. A Vite plugin indexes the frontmatter at build time; post bodies load on demand.
- TanStack Query and Supabase for the live NHL data.
- Biome for formatting and linting, including custom design-system rules in [`lint/design/`](lint/design/README.md).
- Playwright for the browser checks in [`tests/browser/`](tests/browser/README.md).

Contributors and coding agents start with [`AGENTS.md`](AGENTS.md).

## Commands

Use Node 22, as CI does. Some commands also need [uv](https://docs.astral.sh/uv/).

```bash
npm install
npm run dev          # local dev server
npm run build        # typecheck + production build into dist/
npm run lint         # Biome: format, lint, design-system and structure rules
node --test tests/*.test.mjs
npm run test:figures # figure components in Chrome and WebKit, zoomed too (needs uv)
npm run test:dashboard # Live NHL charts and the writing map in both browsers (needs uv)
npm run test:navigation # links, Back and Forward in both browsers (needs uv)
npm run embed        # rebuild the latent-space map after editing a post, project or talk (needs uv)
```

Live NHL reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `.env.local`. Without them its pages show an error, and the build, the tests and the browser checks still work.

The build fails if a Markdown file in `src/content/blog/`, `projects/` or `talks/` changed since the latent map was last built. Run `npm run embed` and commit `public/latent/`.

The browser checks use the Chrome on your machine and the WebKit that Playwright installs. [`tests/browser/README.md`](tests/browser/README.md) covers setup and running one browser or page.

## Layout

```
src/
  main.tsx               entry: mounts <App />
  app/                   the application layer: composes everything below
    app.tsx              providers (TanStack Query, theme, tooltips)
    router.tsx           every route, each lazy-loaded
    layout/              site shell: header, footer, command palette
    routes/              one file per page; a page with private parts gets a folder (home/)
  features/              self-contained areas of the site
    articles/            markdown page and article layout for posts, projects and talks
    latent/              latent-space map: data loading, tokenizer, map components
    nhl/                 live NHL dashboard: api/, components/, hooks/, utils/, types.ts
    search/              site search
  components/
    ui/                  shadcn primitives with the house variants (see DESIGN.md)
    theme-provider.tsx   light/dark theme
  registry/              house components (Prose, RowList, PageHeader, …), to be published as a shadcn registry
    visualization/       plots, labels, controls and interaction for figures
  hooks/                 hooks shared across features
  lib/                   shared helpers: content loading, formatting, Supabase client, cn()
  types/                 ambient types (the virtual content index)
  content/               markdown: blog/, projects/, talks/
  index.css              design tokens and Tailwind setup
public/
  media/blog/<slug>/     images, GIFs and notebooks for each post
  media/projects/<slug>/ the same for each project
  slides/ decks/ papers/ talk slides, HTML decks and papers
  latent/                generated latent-map data (npm run embed)
  resume.pdf
deploy/                  container image, Caddy config, redirects, home-server units
lint/design/             Biome GritQL rules for the design system, with fixtures and a guide
scripts/latent/          builds the latent-space map from the posts, projects and talks
tests/                   node:test suites; browser/ holds the figure and dashboard checks
```

### Rules

The layout follows [Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md). Biome enforces these rules in `npm run lint` and in the PR check (`biome.json`, tested by `tests/structure-lint.test.mjs`):

- **Imports run one way: shared code → features → app.** `components/`, `hooks/`, `lib/`, `registry/`, `types/` and any module at the `src/` root (except `main.tsx`) can't import a feature or `app/`. Features can't import `app/`.
- **Features don't import each other.** When something needs two features (the command palette searches the site and the latent map), it lives in `src/app/` and composes them there.
- **Imports use the `@/` alias, with no `./` or `../` segments**, so moving a file only changes the imports that point at it, and no path can walk around the rules above.
- **File names are kebab-case.** Components keep their PascalCase export names (`live-nhl-dashboard.tsx` exports `LiveNhlDashboard`).
- **No barrel files or `export *`.** Import the file you need; barrels make Vite's tree-shaking worse.
- **A new feature gets its own entry in `biome.json`.** Until it has one, it can't import even its own files, and a test fails if any folder in `src/features/` is missing an entry.

Where new code goes:

- Code that only one page uses goes next to that route.
- Code for one area of the site goes in its feature.
- Code that two or more features need moves down into `components/`, `hooks/` or `lib/`.

Asset URLs are kebab-case and named after the post that uses them: `/media/blog/<slug>/<file>`. When an asset moves, add its old path to `deploy/redirects.caddy` so existing links keep working.

## Hosting

The site is a static build served by Caddy in a Podman container on a home server, reached through a Cloudflare tunnel. Each push to `main` builds a multi-arch image and pushes it to GHCR, and the server pulls new images automatically. Setup is in [`deploy/pi/README.md`](deploy/pi/README.md). The old `dylanskinner65.github.io` address redirects here (`deploy/pages-redirect/`).
