# Browser checks

Two suites open the site in Chrome and WebKit and use it as a reader would. They measure labels, maths, sizes and overflow, and they press, drag, tap and type.

| Command | Covers |
|---|---|
| `npm run test:figures` | `/dev/visualization` and every post in `posts.json` |
| `npm run test:dashboard` | The Live NHL charts, the homepage map and the lab, with the made-up data in `dashboard_fixture.py` |

Both cover desktop and phones, light and dark, zoom, and reduced motion. Neither needs a key or reads real data. Outside localhost they only load Google Fonts.

## Running them

You need [uv](https://docs.astral.sh/uv/) and `npm ci`. The scripts pin their own Playwright, which picks the browser builds:

```bash
uv run --no-project --with-requirements tests/browser/figures.py playwright install --with-deps chromium webkit
export CHROME_CHANNEL=chromium   # as in CI. Without it, the checks use your installed Chrome

npm run test:figures -- --page kde --browser webkit --shots /tmp/shots
npm run test:dashboard -- --only maps
```

`--shots` saves a picture of every figure, plus `FAILED-*.png` with the screen as a check failed, for the first three failures of each run. An error thrown by the page is pictured at the next check, or before the page closes, so the screen can be a moment later. Leave it out for a faster run. `WEBKIT_EXECUTABLE` points at another WebKit build.

## In a pull request

`.github/workflows/browser.yml` runs the suites that the changed files need, one job for each browser. `scope.mjs` holds the rules:

- Articles and their figures run the figure checks.
- The NHL pages, the homepage and the writing map run the dashboard checks. Editing a post also rebuilds `public/latent/`, so it runs both.
- Shared code, styles, dependencies and these checks run both. So does any file that no rule names.
- Documentation and tools run neither.

Every job uploads its screenshots and `log.txt`, whether it passed or failed. They are under **Artifacts** on the run's summary page for 14 days. `Browser result` is the one check that always reports, so make that one required.

## Adding a figure

1. Register it in `src/registry/prose.tsx` with `figureBlock()`, and use its directive in an article.
2. Add the article to `posts.json` with the name of its check and its number of numbered figures.
3. Write that function in `articles.py`. `Post` already checks the labels, target sizes, overflow, motion and links, so write what the reader can do with each figure.

If a figure turns, call `rotation()` on it, and `independent()` if the post has two. Every turning figure is paused as the page opens, so that its labels hold still to be measured. `check.turning` lists the ones that were turning by themselves.

`tests/browser-coverage.test.mjs` fails until the first two are done and the function exists and opens that article. The browser run compares the address it lands on with `posts.json`, so a copied check can't pass on the post it came from. It also fails if a figure with controls was never operated, or if nothing used the keyboard and a pointer (a finger in the phone modes).

## Changing the harness

`test_harness.py` checks that a run fails, and leaves a picture, for the wrong post, an error on the page and a crash. CI runs it first. The command is at the top of the file.

## Updating Playwright

Change the version at the top of `figures.py` and `dashboard_charts.py` together. Dependabot doesn't read them.
