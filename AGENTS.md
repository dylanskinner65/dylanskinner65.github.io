# Working on this site

For contributors and coding agents. [`README.md`](README.md) covers setup, commands and where files go. [`DESIGN.md`](DESIGN.md) covers how the site looks and behaves.

## Before you write

- **Changing how something looks?** Read the section of `DESIGN.md` for it. Copy a nearby page that follows it.
- **Making a chart or figure?** Start with the table under [Figures](DESIGN.md#figures-signature), and run `npm run dev` to see each piece at `/dev/visualization`.
- **Making something shared?** Follow [Adding a shared piece](DESIGN.md#adding-a-shared-piece).
- **Writing or revising a math post?** Use the [blog writing style skill](.agents/skills/blog-writing-style/SKILL.md) to compare the new prose with the author’s earlier writing.
- **Adding a post, or its artwork?** Use [`.agents/skills/blog-illustration/SKILL.md`](.agents/skills/blog-illustration/SKILL.md) for the illustration.

## Rules that catch people out

- Import with `@/`, never `./` or `../`. Shared code can't import a feature, and features can't import each other.
- Use a component's `variant` or `size`. `className` on a system component is for layout only.
- Colours come from tokens, and chart colours from `src/registry/visualization/colors.ts`. The `--chart-*` tokens belong to topics on the writing map.
- Anything a pointer can do, the keyboard can do too.
- Live NHL pages can't load KaTeX. `DESIGN.md` lists the figure pieces they can import.
- Don't edit `public/latent/` by hand. `npm run embed` writes it.

## Check your work

| You changed | Run |
|---|---|
| Anything | `npm run lint`, `node --test tests/*.test.mjs` and `npm run build` |
| A post's figure | also `npm run test:figures` |
| Live NHL, the writing map or the home page | also `npm run test:dashboard` |
| Links, scrolling, focus after a navigation, `RowList` or the router | also `npm run test:navigation` |
| `src/registry/visualization/`, `src/components/ui/`, `src/index.css` or other shared code | also `npm run test:figures` and `npm run test:dashboard` |
| Markdown in `src/content/blog/`, `projects/` or `talks/`, even one word | `npm run embed` before the build, and commit `public/latent/`. Then `npm run test:figures` for the Markdown and `npm run test:dashboard` for the new map |
| A blog illustration | also `python3 .agents/skills/blog-illustration/scripts/art.py check` |

Run browser checks locally. [`tests/browser/README.md`](tests/browser/README.md#choosing-a-suite) covers choosing a suite and saving screenshots.

- Read lint warnings. They don't fail, but each needs a fix or a reason.
- Don't silence, loosen or skip a check to get a change through. A real exception follows [Exceptions](DESIGN.md#exceptions).
- When you fix a bug that has happened before, [add the check that would have caught it](DESIGN.md#when-a-bug-comes-back).
- Passing checks don't cover everything. Look at the page in light and dark, on a phone width and a desktop one, and check any maths against a source other than the code.
- Say which checks you ran, which you didn't, and what still needs a person.
