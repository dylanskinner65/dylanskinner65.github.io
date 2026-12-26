---
name: Dylan Skinner
description: Ink on paper for maths, models and the writing about them.
colors:
  paper: "#f7f6f2"
  ink: "#15181f"
  sheet: "#ffffff"
  pencil: "#5d6371"
  rule: "rgba(21, 24, 31, 0.1)"
  wash: "#ecebe5"
  periwinkle: "#3a5bd9"
  periwinkle-wash: "#e7ebfb"
  periwinkle-ink: "#1f3184"
  red-pen: "#d43c45"
  live-green: "#1f8a4c"
  night: "#0d0f14"
  night-sheet: "#141821"
  bone: "#e8e6df"
  night-pencil: "#8d93a1"
  night-wash: "#1b202c"
  night-periwinkle: "#8fb0ff"
  night-live-green: "#4cc38a"
  topic-agents: "#6d8bfb"
  topic-rl: "#b25800"
  topic-optimization: "#008f5f"
  topic-trees: "#f23d66"
  topic-statistics: "#8052c0"
  topic-knots: "#1daec2"
  topic-applied: "#be9500"
typography:
  display:
    fontFamily: "STIX Two Text, Iowan Old Style, Georgia, serif"
    fontSize: "4.5rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "STIX Two Text, Iowan Old Style, Georgia, serif"
    fontSize: "2.25rem"
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "STIX Two Text, Iowan Old Style, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.625
  ui:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  numeral:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.4
    fontFeature: "\"tnum\""
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  full: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
  "12": "48px"
  "16": "64px"
  "24": "96px"
components:
  button-primary:
    backgroundColor: "{colors.periwinkle}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "8px 16px"
  button-ghost:
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "8px 12px"
  card:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "24px"
  row:
    textColor: "{colors.ink}"
    padding: "16px 0"
  result-tag:
    backgroundColor: "{colors.periwinkle-wash}"
    textColor: "{colors.periwinkle-ink}"
    typography: "{typography.numeral}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  input-search:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "36px"
---

# Design System: Dylan Skinner

## Overview

**Creative North Star: "The Lab Notebook"**

A working researcher's notebook, kept neatly. Paper, ink and one blue pen. The work itself is the decoration: the latent-space map, the equations, the charts and the measured results. Everything around them stays quiet so they can be read. Pages are written in the first person and show how something was measured, not just the headline number.

Density is comfortable rather than sparse. Lists are plain rows with a date and a line of description, not grids of boxed cards. The serif carries the voice (names, titles, headings). The sans carries the reading and the interface. The mono appears only where a number needs to line up.

The home page is the reference surface. It was reviewed with Impeccable on 2026-12-08, and every rule below is drawn from it or from the shared tokens in `src/index.css`.

**Key Characteristics:**
- Paper and ink, light and dark, with periwinkle as the single accent.
- Italic serif for names and headings; Inter for body text; mono for dates and numbers only.
- Plain rows over cards; cards hold something you interact with.
- Flat surfaces, hairline rules, no decoration layers.
- Data colours belong to topics and keep them everywhere (map, dots, charts).

## Colors

A warm paper and a cool ink, with one periwinkle accent borrowed from the latent map.

### Primary
- **Periwinkle** (light: `periwinkle`, dark: `night-periwinkle`): links, focus rings, the selected state, the caret and text selection. It is the colour of the "agents & LLMs" topic on the map, which is why the accent is blue.
- **Periwinkle Wash / Periwinkle Ink**: the tinted background and its text for result tags and the active row.

### Neutral
- **Paper** / **Night**: the page.
- **Sheet** / **Night Sheet**: raised surfaces (cards, popovers, the map frame).
- **Ink** / **Bone**: body text and headings.
- **Pencil** / **Night Pencil**: secondary text, dates and captions. Must stay at 4.5:1 or better on its surface.
- **Wash** / **Night Wash**: muted fills (hover, code background).
- **Rule**: hairline borders and dividers (ink at 10% alpha).
- **Red Pen**: errors and destructive actions only.
- **Live Green** / **Night Live Green** (`--success`): "live" and "copied" states only. Always paired with a label or icon.

### Data colours
Seven topic colours identify the topics on the latent map and everywhere that topic appears. In order, they are agents & LLMs, reinforcement learning, optimization, trees & boosting, statistics, knots & topology, and applied ML (`topic-*` above). They live in `--chart-1` … `--chart-7` and in `TOPIC_COLORS` (`src/features/latent/components/latent-space.tsx`), and the two must match. One set serves both themes.

The set was chosen on 2026-12-10 with the dataviz validator, comparing every pair because any two topics can sit side by side on the map. It passes every check in both themes:
- every pair is distinguishable for red-green colour-blind readers (worst ΔE 8.5);
- every pair is distinguishable with normal vision (worst ΔE 15.1).

Sports teams are the one other data colour. On the NHL dashboard a team's own colour marks its bars, its chart area and the win probability of whichever team is ahead. As text, a team colour goes through `readableTeamColor` (`src/features/nhl/utils/teams.ts`), which darkens it on paper or lightens it on night until it reaches 4.5:1.

On paper, agents, knots and applied ML sit under 3:1 contrast. They are allowed because the map always has a colour key and hover labels, so colour is never the only cue.

### Named Rules
**The One Pen Rule.** Periwinkle is the only accent in the interface. Status colours (red pen; a green only for "live") must carry an icon or a label, never colour alone.

**The Topic Owns Its Colour Rule.** A data colour means a topic. It never decorates, and it never means "series 4" in an unrelated chart. Text never wears a topic colour; a dot or mark beside the text carries it. (Team win probabilities are the one exception, and only through `readableTeamColor`.)

## Typography

**Display Font:** STIX Two Text (with Iowan Old Style, Georgia)
**Body Font:** Inter (with system-ui)
**Label/Mono Font:** JetBrains Mono

**Character:** A bookish maths serif against a neutral sans. The serif in italic is the signature, the way the name is written on the cover of the notebook.

### Hierarchy
The scale is Tailwind's default steps, with nothing in between and nothing below 12px:

| Step | Size | Use |
|---|---|---|
| xs | 12px | dates, counts, captions (mono for numbers) |
| sm | 14px | interface text, nav, descriptions in dense rows |
| base | 16px | interface body, row descriptions |
| lg | 18px | long-form reading (posts, project write-ups) |
| xl | 20px | lead paragraph, row titles |
| 2xl | 24px | **Title**: section headings, card titles |
| 3xl | 30px | prose h2 |
| 4xl | 36px | **Headline**: page titles on index pages |
| 5xl | 48px | post titles |
| 7xl | 72px | **Display**: the home-page name only |

- **Display** (serif italic, 400, 72px, line-height 1): the name on the home page.
- **Headline** (serif italic, 400, 36–48px, 1.15): page and post titles.
- **Title** (serif italic, 400, 20–24px, 1.25): section headings, row and card titles.
- **Body** (Inter 400, 18px, 1.625, max 64ch): posts and long reading. Interface body is 16px.
- **Numeral** (JetBrains Mono 400, 12px, tabular figures): dates, counts and scores.

The site uses 28 font-and-size combinations today (82 distinct text styles). Moving onto this scale is step 4.

### Named Rules
**The Twelve Pixel Floor.** No text below 12px, and no arbitrary sizes (`text-[11px]`). If something doesn't fit at 12px, it needs less text, not a smaller font.

**The Mono Means Numbers Rule.** The mono font is for dates, scores, counts and code. It is never used for labels, eyebrows or navigation.

**The No Shouting Rule.** No all-caps, letter-spaced labels. Section labels are small italic serif headings in sentence case.

**The Upright Reading Rule.** Body text in posts is upright Inter at full ink. Italic is for headings, the opening paragraph under a title, captions and emphasis the writer chose. Never set whole paragraphs in italic, light weight or reduced opacity.

## Layout

A single reading column inside a 7xl (1280px) frame with a 16px gutter on phones. Long-form text is capped at 64ch. Index pages (blog, projects, talks) are rows down that column. The home page adds a sticky map card at the side on wide screens.

Spacing uses the 4px Tailwind steps listed in the frontmatter. Sections are separated by 64–96px. Rows are separated by a hairline rule and 16px of padding. Hero text, section headings and the footer share one left edge.

## Elevation & Depth

Flat. Depth comes from the Sheet surface against Paper and from hairline rules, not from shadows. The only shadows allowed are shadcn's defaults on floating layers (popover, dropdown, dialog, tooltip). Outside the shadcn components the site has 21 shadows today, 19 of them in the NHL dashboard; they go in step 4.

### Named Rules
**The Flat Page Rule.** Nothing on the page casts a shadow. Only things that float above the page (menus, dialogs, tooltips) do.

## Shapes

Gently rounded: 8px (`--radius`) is the base. Inputs and buttons use 6px, cards 12px, tags 4px. Full rounding is only for dots and the avatar. Borders are 1px rules. Heavier strokes are reserved for the blockquote's 4px left rule and the selected state.

## Components

System components live in two places: `src/components/ui/` (shadcn primitives with the house variants below) and `src/registry/` (house components: `Prose`, `RowList`, `PageHeader`, `Compare`, `CodeTabs`, `CopyButton`, `MarkdownText`, and the figure components under Figures below). Pages use these and choose a variant; they don't restyle them. The rules in `lint/design/` enforce this, along with the colour, type and flat-page rules. `npm run lint` and the PR check fail on raw colours, Tailwind palette colours, one-off type, shadows and blur, and on visual classes, or classes passed in from a variable, on `Card`, `CardTitle`, `Badge` or `Button`. `tests/design-lint.test.mjs` checks each rule against the fixtures in `lint/design/fixtures/`. The rules read class strings as written, so they don't follow a renamed import (`Card as Panel`) or classes assembled elsewhere and passed through a variable to a plain element. A real exception names its rule and gives a reason: `// biome-ignore lint/plugin/no-raw-colour: <reason>`.

### Buttons
- **Shape:** 6px radius, 36px tall (32px small, 40px large).
- **Primary:** periwinkle fill, sheet text. One per view at most.
- **Flat outline** (`flat-outline`): an outline with no fill or shadow and a 2px focus outline, for a button that sits with raw controls, such as the Live NHL goal buttons. Elsewhere use Outline.
- **Ghost / Outline:** ink text; a wash fill on hover. These are the default for toolbars and actions in a row.
- **Hover / Focus:** colour change only, no movement. The focus ring is periwinkle at 50%.

### Rows
The house list format (Latest, Writing, Projects, Talks, Work):
- `RowList` in `src/registry/row-list.tsx`.
- Serif italic title, with a mono date on the right.
- A description in Pencil, capped at 64ch and never cut off.
- An optional second line with a result tag and plain meta text (venue, category, kind).

Hovering a row tints it with Wash and lights the related dots on the map. These replace card grids for lists.

### Cards / Containers
- **Use:** something you interact with or that frames live content (the map, the NHL scoreboard, a comparison figure). Lists are not cards.
- **Corner Style:** 12px.
- **Background:** Sheet, with a 1px rule border and no shadow.
- **Title:** `CardTitle` is serif italic by default; pages change only its size.
- **Variants:** `variant="default" | "callout"` (callout is the periwinkle-washed summary box).
- **Sizes:** `size="default" | "sm" | "flush"`. `sm` is for compact side panels; `flush` has no padding, for code, figures and tables that run to the edge.

### Result Tag
- `<Badge variant="result">`.
- A small mono tag in Periwinkle Wash that states a measured outcome ("91% with a minute left").
- At most one per row.
- Technology stacks are not tags; they go in the write-up.

### Inputs / Fields
- Sheet background, 1px input rule, 6px radius.
- Focus: periwinkle ring.
- The placeholder is an example query and must fit at every width.

### Navigation
- Sentence-case Inter at 14px, Pencil at rest and Ink when hovered or active.
- The search box with its keyboard shortcut ("⌘K" on Mac, "Ctrl K" elsewhere) and the theme toggle sit on the right.

### Prose (signature)
Markdown posts with KaTeX maths:
- Display equations are centred and scroll sideways on phones instead of overflowing.
- All maths, inline and display, uses the text colour, like a textbook. Maths is never periwinkle.
- The indicator function is `\indicator`, a double-struck 1: `$\indicator_{B_i}(x)$`. Never write it as `\mathbb{I}`, `\mathbf{1}` or a plain `I`; those stay ordinary letters and numbers for everything else. It takes subscripts, superscripts and accents, and matches the size and colour of the maths around it, including an outer `\textcolor`.
- House notation lives in `src/registry/rehype-math.ts`. A new Markdown renderer uses `rehypeMath`, not `rehype-katex`, so the macros work everywhere.
- Code blocks use mono at 0.85em on Wash.
- A long docstring can start folded with `:::code-tabs{docstring="fold"}`. The copy button still copies it.
- Comparisons use the `flush` card. Interactive figures sit on the page between two rules; see Figures.
- The thesis callout uses a periwinkle left rule.

### Figures (signature)
Every chart and interactive figure is built from `src/registry/visualization/`. Run `npm run dev` and open `/dev/visualization` to see each piece working. That page isn't in the production build.

| Need | Use | From |
|---|---|---|
| Title, reset, numbered caption, link to the next figure | `FigureFrame` | `figure-frame.tsx` |
| The row of thumbnails that opens a post | `FigureLinks` | `figure-links.tsx` |
| A chart with axes | `Plot` | `visualization/plot.tsx` |
| A diagram without axes | `Canvas` and `Drawing` | `visualization/drawing.tsx` |
| A drawing whose height comes from CSS | `SizedCanvas` | `visualization/sized-canvas.tsx` |
| Rules and tick values in a drawing without maths | `Grid` and `Ticks`; `Plot` has its own | `visualization/axis.tsx` |
| An estimate with its range | `Interval` | `visualization/interval.tsx` |
| Words in a drawing | `Label` | `visualization/drawing.tsx` |
| Marks that must stop at the axes | `Clip` | `visualization/drawing.tsx` |
| Maths or numbers in a drawing | `PlotLabel` | `visualization/plot-label.tsx` |
| The same, from a mark inside a `Drawing` | `MathLabel` | `visualization/plot-label.tsx` |
| A sentence that contains maths | `MathText` | `visualization/math-text.tsx` |
| A note on the selected mark | `PlotTooltip` | `visualization/plot-label.tsx` |
| Naming the series, by shape, line or dash | `Legend`, or `Swatch` for one mark | `visualization/legend.tsx` |
| One of a few modes | `Options` | `visualization/controls.tsx` |
| One of a few choices, compared by a number | `BarOptions` | `visualization/controls.tsx` |
| A continuous parameter | `Slider` | `visualization/controls.tsx` |
| Numbered steps | `Stepper`, or `StepArrow` to build your own row | `visualization/controls.tsx` |
| The current numbers | `Readouts` | `visualization/controls.tsx` |
| A point the reader moves | `DragHandle` | `visualization/interaction.tsx` |
| Several points along one axis | `DragPoints` | `visualization/interaction.tsx` |
| A press or sideways drag on anything else | `usePress` | `visualization/interaction.tsx` |
| The arithmetic behind a figure, folded away | `Workings` and `Equation`, passed as `details` | `visualization/workings.tsx` |
| Keyboard access to data points, until the focus leaves | `Inspector` | `visualization/interaction.tsx` |
| A chart that selects one observation and keeps it, as in a link | `Scrubber` | `visualization/scrubber.tsx` |
| Scales, snapping and paths | `plotFrame`, `linearScale`, `snap`, `linePath`, `curvePath` | `visualization/scale.ts` |
| Inks | `ink`, `pencil`, `rule`, `paper`, `primary` and seven series inks | `visualization/colors.ts` |

Dashboards such as Live NHL use the same pieces, but show numbers in Inter and must not load KaTeX, which they have no use for. They can import `axis`, `colors`, `drawing`, `interaction`, `interval`, `legend`, `scale`, `scrubber` and `sized-canvas`. `plot`, `plot-label`, `controls`, `math-text` and `workings` load KaTeX. A test fails if an NHL page does.

A figure keeps its own state and model, and passes numbers in. Nothing in `visualization/` knows about a post. If two figures need the same new piece, add it there with an example on the showcase page. A post keeps only its model and the drawing that no other post needs, such as the terrain in Gradient Descent, the points in Prime Spiral or the patients in Decision Trees.

To put a figure in a post, add its view to that post's `figureBlock` in `prose.tsx`, with the height to reserve while it loads. Measure the height at 320, 390, 768 and 1280px and reserve slightly less.

```tsx
<FigureFrame number={1} title="How steep is it?" resetLabel="Reset point" reset={() => set(1)} caption={…}>
	<Legend items={[[ink, "Loss"], [blue, "Tangent", "dash"]]} />
	<Plot
		x={{ domain: [-3, 3], ticks: [-2, 0, 2], title: "Weight" }}
		y={{ domain: [0, 5], ticks: [0, 2, 4] }}
		label={`At ${fmt(at, 2)} the loss is ${fmt(loss(at), 2)}.`}
		pick={(point) => set(snap(point.x, range))}
		overlay={(frame) => <PlotLabel frame={frame} x={frame.x(2)} y={frame.y(4)}>{"w^2"}</PlotLabel>}
	>
		{({ x, y }) => <circle cx={x(at)} cy={y(loss(at))} r={5.5} fill={ink} />}
	</Plot>
	<Slider label="Weight" value={at} onChange={set} {...range} />
</FigureFrame>
```

**Layout**
- A figure needs a `@container` ancestor. `NumberedFigure` in `prose.tsx` provides it in a post.
- From top to bottom: title and reset, options, legend, plot, readouts, controls, caption. A figure is at most 760px wide.
- Drawings are measured, not scaled, so 12px text is 12px on a phone. Below 460px a plot uses its first `height` and 12px ticks; above it, the second and 14px.
- Pass a `margin` when tick labels are wider than two digits, or when there is no axis title. Every label must stay inside the drawing.
- When a handle sits at the first or last value, widen the `domain` a little past it so the handle doesn't cover a tick label.
- When both axes need the same scale, as for a circle, pass `height` as a function of the width.
- A `Drawing` fills its `Canvas`. For two drawings side by side, give each its own `Canvas`.
- `Readouts` columns are equal. Pass `fitted` when one holds an equation and the others hold short numbers.

**Colour**
- `ink` is the data or the true curve, `primary` is the value the reader is changing, and `pencil` is a reference such as the previous step.
- The other series use the inks: blue, orange, green, rose, purple, teal, gold (`--illustration-1` … `-7`). They reach 4.5:1 on the page in both themes, so a readout can wear the ink of its mark. These are drawing inks, not the topic colours in `--chart-*`.
- A colour keeps its meaning through a whole post. Series also differ by shape or dash, and the legend names every one.

**Interaction**
- Anything a pointer can do, a keyboard can do. Pair `pick` with a `Slider` for the same value. `DragHandle` and `Inspector` already contain a range input, so give them a name.
- Controls are at least 44px tall and show a focus ring.
- A finger that scrolls past a plot must not change it. `pick`, `DragPoints` and `Scrubber` share `usePress`, which waits for a tap or a sideways drag. A vertical swipe never picks, even when the browser has nothing to scroll. Two fingers zoom the page and never pick. A second finger leaves a drag alone, except on a `Scrubber`, whose choice can change the address: there it drops the preview (`fragile`).
- A tooltip never holds the only copy of a fact. Put it in `label` or `valueText` too.
- Motion follows an action and is skipped when `calm()` is true. Nothing plays by itself.
- A caption is read out when it changes. Pass `announce={false}` to `FigureFrame` while a figure plays.

**Words**
- `label` says what the figure shows now, with the current numbers. The caption says what to notice.
- Numbers and maths are KaTeX. Words are Inter. Captions, option names, readout labels and plot labels are plain strings with maths between dollar signs: `"Step $12$ of $180$"`. A `Legend` with maths also needs `renderLabel={math}`, from `math-text.tsx`.
- Browsers leave maths out of a control's spoken name. The shared controls spell a number out themselves. Anything more needs `accessibleName` on `Options`, `name` on `Slider`, or an `aria-label`.
- Words or numbers on top of a busy drawing take `halo`.

**The Labels Are HTML Rule.** Never put maths in a `foreignObject`. WebKit scales it separately from its SVG under zoom, and the labels drift off the axes even though `getBoundingClientRect` says they haven't. `PlotLabel` places HTML by percentage in the box the SVG fills, ignores the pointer, and sets its own size whatever the post does to `.katex`. If you use it with `Canvas` and `Drawing`, keep the drawing the only thing in that box that takes up space. `MathLabel` does the same from inside a `Drawing`, and covers every shape in it.

[`docs/static-graphs.md`](docs/static-graphs.md) lists the graphs that are still images.

Before merging a figure, run `npm run test:figures`. It checks label positions and sizes, pointer, touch and keyboard input in Chrome and WebKit, on desktop, on phones and zoomed. For a change to the NHL charts, the writing map or a piece they share, also run `npm run test:dashboard`, which builds the site against made-up games.

### Latent Map (signature)
- Topic-coloured dots on the page surface.
- Light mode: smaller solid dots with no glow. Dark mode: soft glow.
- A colour key always sits next to the map.
- This is a one-off and stays app code, not part of the registry.

## Do's and Don'ts

### Do:
- **Do** use the token colours (`bg-background`, `text-muted-foreground`, `border-border`) and never a raw hex or a Tailwind palette colour (`orange-500`, `emerald-400`).
- **Do** use the type scale steps; the floor is 12px.
- **Do** list things as rows; use a card only for interactive or live content.
- **Do** put a measured result in a result tag and a topic in a topic dot.
- **Do** cap long text at 64ch and let headings balance (`text-wrap: balance`).
- **Do** check both themes; dark mode values are chosen, not inverted.

### Don't:
- **Don't** use all-caps letter-spaced labels or eyebrows ("APPLICATION / LIVE TRACKING", "6 PROJECTS").
- **Don't** use the mono font for anything but numbers, dates and code.
- **Don't** add film grain, animated gradients, glows or frosted glass.
- **Don't** add stack or technology tag pills under rows.
- **Don't** use pulsing status dots or a green that isn't a token.
- **Don't** override a system component's look with `className` at the place it's used. Add or change a variant instead. Layout (margin, width, grid placement) is fine.
- **Don't** add boilerplate ("© 2026 … ALL RIGHTS RESERVED").
