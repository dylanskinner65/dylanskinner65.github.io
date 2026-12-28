# Browser checks

Run these suites locally to check the site in Chrome and WebKit. They measure labels, maths, sizes and overflow, and they press, drag, tap and type. GitHub Actions doesn't launch browsers on pull requests.

| Command | Covers |
|---|---|
| `npm run test:figures` | `/dev/visualization`, every post in `posts.json`, and two posts without figures, for their wide maths, code and comparisons |
| `npm run test:dashboard` | The Live NHL charts and schedule, links to missing plays, the homepage map, the lab, the header's menu, the lists and footer with large text, and the command palette, with the made-up data in `dashboard_fixture.py` |
| `npm run test:navigation` | Section and figure links, code tabs, Search, the blog list, Read next, slow and failed articles, and Back and Forward from each |

They cover desktop and phones, light and dark, and reduced motion. The first two also cover zoom. None needs a key or reads real data. Outside localhost they only load Google Fonts.

## Running them

You need [uv](https://docs.astral.sh/uv/) and `npm ci`. The scripts pin their own Playwright, which picks the browser builds:

```bash
uv run --no-project --with-requirements tests/browser/figures.py playwright install --with-deps chromium webkit
export CHROME_CHANNEL=chromium   # Omit this to use your installed Chrome.

npm run test:figures -- --page kde --browser webkit --shots /tmp/shots
npm run test:dashboard -- --only maps
```

`--shots` saves a picture of every figure, plus `FAILED-*.png` with the screen as a check failed, for the first three failures of each run. An error thrown by the page is pictured at the next check, or before the page closes, so the screen can be a moment later. Leave it out for a faster run. `WEBKIT_EXECUTABLE` points at another WebKit build.

## Choosing a suite

Use the figure suite for article figures and the dashboard suite for Live NHL, the homepage, the writing map, the header's menu and the command palette. Use the navigation suite when a change affects where a link, Back or Forward leaves the scroll and the focus. Run the figure and dashboard suites for shared components, styles, dependencies or changes to the harness. Editing a post also rebuilds the writing map, so check both. For a visual change, attach relevant screenshots from `--shots` to the pull request.

## Adding a figure

1. Register it in `src/registry/prose.tsx` with `figureBlock()`, and use its directive in an article.
2. Add the article to `posts.json` with the name of its check and its number of numbered figures.
3. Write that function in `articles.py`. `Post` already checks the labels, target sizes, overflow, motion and links, so write what the reader can do with each figure.

If a figure turns, call `rotation()` on it, and `independent()` if the post has two. Every turning figure is paused as the page opens, so that its labels hold still to be measured. `check.turning` lists the ones that were turning by themselves.

`tests/browser-coverage.test.mjs` fails until the first two are done and the function exists and opens that article. The browser run compares the address it lands on with `posts.json`, so a copied check can't pass on the post it came from. It also fails if a figure with controls was never operated, or if nothing used the keyboard and a pointer (a finger in the phone modes).

## Changing the harness

`test_harness.py` checks that a run fails, and leaves a picture, for the wrong post, an error on the page and a crash. Run it locally with the command at the top of the file.

## Updating Playwright

Change the version at the top of `figures.py`, `dashboard_charts.py` and `navigation.py` together. Dependabot doesn't read them.
