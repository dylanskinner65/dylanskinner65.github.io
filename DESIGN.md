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

System components live in two places: `src/components/ui/` (shadcn primitives with the house variants below) and `src/registry/` (house components: `Prose`, `RowList`, `PageHeader`, `Compare`, `Code`, `CodeTabs`, `CopyButton`, `SidewaysScroll`, `MarkdownText`, and the figure components under Figures below). Pages use these and choose a variant; they don't restyle them. [Enforcement](#enforcement) says what checks that, and [Adding a shared piece](#adding-a-shared-piece) says how to make a new one.

### Buttons
- **Shape:** 6px radius, 36px tall (32px small, 40px large).
- **Primary:** periwinkle fill, sheet text. One per view at most.
- **Flat outline** (`flat-outline`): an outline with no fill or shadow and a 2px focus outline, for a button that sits with raw controls, such as the Live NHL goal buttons. Elsewhere use Outline.
- **Ghost / Outline:** ink text; a wash fill on hover. These are the default for toolbars and actions in a row.
- **Hover / Focus:** colour change only, no movement. The focus ring is periwinkle at 50%. A raw control uses `focus-visible:outline-2 focus-visible:outline-ring`.

### Rows
The house list format (Latest, Writing, Projects, Talks, Work):
- `RowList` in `src/registry/row-list.tsx`.
- Serif italic title, with a mono date on the right. The date shows its year.
- On the blog list, the post's topic in Pencil above the title, with its dot (`TopicLabel` in `src/features/latent/components/`), as in Selected writing on the home page. The name comes from the map's data, never a guess, and a post that isn't on the map has none. It is plain text, not a tag or a filter.
- A description in Pencil, capped at 64ch and never cut off.
- An optional second line with a result tag and plain meta text (venue, category, kind).
- An optional drawing beside the title.
- With large text the list's own width decides what fits: under 28rem the date goes below the title and the description runs the full width, and under 16rem the drawing goes below the date. Long words wrap. The page's outer element needs `@container/rows` for this. Recently published on the home page is a shorter list with no descriptions. Its date also goes below the title under 28rem.

Hovering a row tints it with Wash and lights the related dots on the map. These replace card grids for lists.

### Read next
The end of a post, when one other post clearly follows it:
- `ReadNext` in `src/features/articles/`: a small italic serif heading in Pencil and one house row, between the two rules above Back to Blog. It is part of the page, not a card.
- The row's description is a reason to read on. In one to three short sentences, say what the next post adds to this one. Don't repeat its own description.
- One post at most, chosen by hand in `src/features/articles/read-next.ts`. Topics, dates and shared words never choose it.
- Leave it out when nothing clearly comes next, or when the post's last section already links there. The post then ends with one rule and Back to Blog. A path ends rather than looping back.
- `tests/read-next.test.mjs` checks that every step leads to another post that exists, that no path loops, and that the last section doesn't already link there. Whether the reason is true, and is worth reading, is for a person.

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
- That is the only site-wide shortcut. A single letter never runs a command, and the shortcut waits while a menu, sheet or dialog is open. Everything else is a named action in the command palette.
- Palette titles write short maths as Unicode (`$L^1$` is "L¹") with `plainMath`, as the header can't load KaTeX.

**Where a link leaves the reader.** Scroll and focus move together. If they don't, the next Tab or arrow key acts on something off screen. `src/app/reading-position.tsx` handles this for every page except Live NHL, which has its own rules, so don't call `scrollTo` or move focus in a page.
- A new page, a new search and a new page of a list start at the top. So does choosing the current page or repeating a search from the search box.
- A link to a section or figure is a plain `<a href="#id">`. It changes the address, scrolls, and focuses the target. The scroll is instant for a figure and for reduced motion. The jump waits for the page to render with its new address, so `Prose` and `Code` are memoised. Keep anything that reads the address out of them. An empty `<a id>` before a heading leads to the heading. Headings down to level 4 also get an id from their words (`src/lib/heading-id.ts`), such as `#section-gini-index`. Renaming a heading changes it. If the article is slow or has to be loaded again, the link still gets there, unless the reader has scrolled, typed or moved on.
- Back and Forward return to the same scroll and focus the link that was followed. If the window is now a different width, seeing the link matters more than the exact scroll. Without one, focus goes to something on screen, never to a control the reader can't see.
- A change made in place, such as typing in Search or picking a code tab, uses `replace` and moves nothing. A step that opens something in place, such as a section on the map, sets `keepPosition` in its state so the page doesn't jump to the top.

### Prose (signature)
Markdown posts with KaTeX maths:
- Display equations are centred and scroll sideways on phones instead of overflowing.
- Anything wide that scrolls inside the page goes in `SidewaysScroll`, as equations and code already do. While part of it is hidden, it is a tab stop with a spoken name, and a bar in its bottom padding marks each edge with more behind it. The bar never sits behind the text. Once it all fits, it has none of these. Don't use a bare `overflow-x-auto`: Safari's keyboard can't reach it.
- All maths, inline and display, uses the text colour, like a textbook. Maths is never periwinkle.
- The indicator function is `\indicator`, a double-struck 1: `$\indicator_{B_i}(x)$`. Never write it as `\mathbb{I}`, `\mathbf{1}` or a plain `I`; those stay ordinary letters and numbers for everything else. It takes subscripts, superscripts and accents, and matches the size and colour of the maths around it, including an outer `\textcolor`.
- House notation lives in `src/registry/rehype-math.ts`. A new Markdown renderer uses `rehypeMath`, not `rehype-katex`, so the macros work everywhere.
- Code blocks use `Code`: mono at 0.85rem on the card. Its colours are in `src/registry/syntax-theme.ts`, and every one reaches 4.5:1 in both themes.
- A long docstring can start folded with `:::code-tabs{docstring="fold"}`. The copy button still copies it.
- Comparisons use the `flush` card. A − or + marks each side as well as the card's tint: on the heading over code, on each item in a list. Headings are in ink. Interactive figures sit on the page between two rules; see Figures.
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
| A 3D drawing that turns | `useRotation`, with `RotationHandle` over the drawing and `RotationControls` under it | `visualization/rotation.tsx` |
| The arithmetic behind a figure, folded away | `Workings` and `Equation`, passed as `details` | `visualization/workings.tsx` |
| Keyboard access to data points, until the focus leaves | `Inspector` | `visualization/interaction.tsx` |
| A chart that selects one observation and keeps it, as in a link | `Scrubber` | `visualization/scrubber.tsx` |
| Scales, snapping and paths | `plotFrame`, `linearScale`, `snap`, `linePath`, `curvePath` | `visualization/scale.ts` |
| Inks | `ink`, `pencil`, `rule`, `paper`, `primary` and seven series inks | `visualization/colors.ts` |

Dashboards such as Live NHL use the same pieces, but show numbers in Inter and must not load KaTeX, which they have no use for. They can import `axis`, `colors`, `drawing`, `interaction`, `interval`, `legend`, `rotation`, `scale`, `scrubber` and `sized-canvas`. `plot`, `plot-label`, `controls`, `math-text` and `workings` load KaTeX. A test fails if an NHL page does.

A figure keeps its own state and model, and passes numbers in. Nothing in `visualization/` knows about a post. If two figures need the same new piece, [add it there](#adding-a-shared-piece). A post keeps only its model and the drawing that no other post needs, such as the terrain in Gradient Descent, the points in Prime Spiral or the patients in Decision Trees.

To put a figure in a post, add its view to that post's `figureBlock` in `prose.tsx`, with the height to reserve while it loads. Measure the height at 320, 390, 768 and 1280px and reserve slightly less. Then give the post its browser checks, as [`tests/browser/README.md`](tests/browser/README.md) describes. A test fails if a registered figure has none.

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
- By default, each figure's interaction is its own: what is hovered, playing, paused or turned in one never changes another, even when they show the same thing. Keep that state in the figure, not in a context or a parent. A post can share its data or a chosen example between figures when the text says so, as Random Forests does with its patient. That session never holds motion or a view.
- Anything a pointer can do, a keyboard can do. Pair `pick` with a `Slider` for the same value. `DragHandle` and `Inspector` already contain a range input, so give them a name.
- Controls are at least 44px tall and show a focus ring.
- A finger that scrolls past a plot must not change it. `pick`, `DragPoints` and `Scrubber` share `usePress`, which waits for a tap or a sideways drag. A vertical swipe never picks, even when the browser has nothing to scroll. Two fingers zoom the page and never pick. A second finger leaves a drag alone, except on a `Scrubber`, whose choice can change the address: there it drops the preview (`fragile`).
- A tooltip never holds the only copy of a fact. Put it in `label` or `valueText` too.
- Motion follows an action and is skipped when `calm()` is true. Nothing plays by itself, except a 3D drawing, whose shape is hard to read from one side. See 3D drawings, below.
- A caption is read out when it changes. Pass `announce={false}` to `FigureFrame` while a figure plays.

**Words**
- `label` says what the figure shows now, with the current numbers. The caption says what to notice.
- Numbers and maths are KaTeX. Words are Inter. Captions, option names, readout labels and plot labels are plain strings with maths between dollar signs: `"Step $12$ of $180$"`. A `Legend` with maths also needs `renderLabel={math}`, from `math-text.tsx`.
- Browsers leave maths out of a control's spoken name. The shared controls spell a number out themselves. Anything more needs `accessibleName` on `Options`, `name` on `Slider`, or an `aria-label`.
- Words or numbers on top of a busy drawing take `halo`.

**3D drawings**

A surface turns slowly by itself, so a reader sees its shape before touching it. `useRotation` holds the view of one drawing. Call it once in each figure that turns, never in a parent or a context, so that dragging, pausing or resetting one leaves the others alone.

```tsx
const rotation = useRotation({ initialAngle: 32, initialTilt: 29 });

<FigureFrame reset={() => { choose(0); rotation.reset(); }} …>
	<div className="relative">
		<Surface angle={rotation.angle} tilt={rotation.tilt} />
		<RotationHandle rotation={rotation} name="Rotate the bowl" />
	</div>
	<RotationControls rotation={rotation} />
</FigureFrame>
```

- It turns only while some of the drawing is on screen and the tab is in front. Away from it no frames run, and it carries on from the same view.
- A drag, a tap or a key holds the view until the reader presses Resume rotation. A swipe or a pinch belongs to the page and changes nothing. `reset()` goes back to the first view and holds it.
- Left and right turn it by 5 degrees, up and down tilt it, Shift makes that 1, and Home resets the view. There is no visible slider.
- With reduced motion it starts still, and it stops if the reader asks for less motion later. The Resume button still works, as that is a reader asking for it.
- The view doesn't depend on what is drawn, so it stays when the shape changes. Don't give the figure a `key` that changes with the shape.
- Pass `fixedTilt` when the drawing has only one tilt. Up and down then turn it too.
- Draw at one scale for the whole turn. Fitting each view to the box makes the surface swell and shrink as it goes round. Labels should glide, not switch sides.

**The Labels Are HTML Rule.** Never put maths in a `foreignObject`. WebKit scales it separately from its SVG under zoom, and the labels drift off the axes even though `getBoundingClientRect` says they haven't. `PlotLabel` places HTML by percentage in the box the SVG fills, ignores the pointer, and sets its own size whatever the post does to `.katex`. If you use it with `Canvas` and `Drawing`, keep the drawing the only thing in that box that takes up space. `MathLabel` does the same from inside a `Drawing`, and covers every shape in it.

[`docs/static-graphs.md`](docs/static-graphs.md) lists the graphs that are still images.

Before merging a figure, run `npm run test:figures`. For a change to the NHL charts, the writing map or a piece they share, also run `npm run test:dashboard`, which builds the site against made-up games. Both use Chrome and WebKit, on desktop, on phones and zoomed.

### Latent Map (signature)
- Topic-coloured dots on the page surface.
- Light mode: smaller solid dots with no glow. Dark mode: soft glow.
- A colour key always sits next to the map.
- Search answers from titles and headings at once. A title typed in full comes first, then a heading typed in full. A result that names a section opens there, and one that names only a post opens at its start. The model that searches by meaning loads on the first typed character, never on hover or focus, and adds its results below. It must not move the controls or a result already on the screen, nor replace the lab’s index once the reader has opened something in it, or while they are pressing on it.
- Each history entry keeps its own search, topic, section, unfolded titles and the row to return to (`src/features/latent/utils/lab-entry.ts`). Opening a section in the lab adds one step, a neighbour takes its place, and Close goes back to the list on the same row. Close on a shared link stays in the lab.
- The lab's address shows the topic and the open section. A typed search never goes in the address. It stays in the tab until the reader chooses Copy link beside the results. A link to a section leaves the search out.
- A link to a section that is no longer on the map says so and offers its post. Never open another section in its place.
- The home page links to the full map at every width, and takes the search and topic along.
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

## Enforcement

Each part of the system is checked in the cheapest place that can see it. A dash means nothing checks it there.

| | Lint error | Lint warning | Browser check | A person decides |
|---|---|---|---|---|
| **Colour** | Raw values, Tailwind palette colours, chart colours written by hand | – | – | Contrast of a new pair, both themes, and whether colour is the only cue |
| **Type and labels** | Sizes off the scale or under 12px, all-caps, raw SVG `<text>`, `foreignObject` | – | Maths labels in figures and words in the main NHL charts are at least 12px and stay inside. Maths labels are painted beside their marks, zoomed too | Whether the words are clear and there are few enough of them |
| **Space and surfaces** | Raw `px`, `rem` or `em` spacing, shadows, blur | – | At normal zoom, the page is never wider than the screen | Hierarchy, balance, a row or a card |
| **Components** | A restyled `Card`, `CardTitle`, `Badge` or `Button`, a filled button made by hand, a second version of a shared primitive | A button that looks like an outline `Button`, a local component with a shared one's name | – | Whether it needs a variant, a new piece or neither |
| **Focus and keyboard** | A one-off focus ring, `focus:` for `focus-visible:`, a slider made by hand | A focus outline removed with nothing in its place | Every figure with controls is operated, and every post by keyboard and by pointer. Section and figure links, Search and the blog list keep the scroll and the focus together, on Back and Forward too. Wide maths and code can be reached and scrolled by keyboard, and add no tab stop when they fit | Focus order, and what a screen reader says |
| **Touch** | A figure control under 44px | Any other button or select under 32px | Figure controls are at least 44px tall. In Chrome, a swipe past a plot doesn't change it | How it feels on a real phone |
| **Motion** | One-off keyframes, movement on hover, loops that ignore reduced motion, animation libraries, a 3D view kept by hand, a context that shares motion between figures | `element.animate()` | With reduced motion, no CSS animation runs in a figure. A drawing that turns stops for reduced motion, off screen and in a background tab, and never moves another | Whether the motion explains anything |
| **Maths and data** | KaTeX imported directly | – | The numbers each post's checks expect | The formula, the derivation, the source and the caption |

- **Lint errors** fail `npm run lint` and the PR check. [`lint/design/README.md`](lint/design/README.md) lists every rule, where it runs and what it can't see.
- **Lint warnings** are printed but don't fail anything. Each marks code that is sometimes right, so fix it or write an exception.
- **Browser checks** run locally with `npm run test:figures`, `npm run test:dashboard` or `npm run test:navigation`. They open the showcase, Search and the blog list, every post with interactive figures, the Live NHL pages, the home page, the map lab and the command palette. Look at every other page yourself. Use `--shots` to save screenshots for visual review.
- **Node tests** (`tests/*.test.mjs`) also fail the PR check. They test the lint rules themselves, the models behind the figures and the markup of the shared controls.
- **A person** decides the last column. Passing checks doesn't mean a figure is clear or its maths is right. Check a figure's numbers against a source other than its own code.

### Exceptions

A real exception silences one rule on one element and gives the reason:

```tsx
// biome-ignore lint/plugin/no-raw-colour: <why this one is right>
{/* biome-ignore lint/plugin/no-raw-plot-text: <between JSX elements> */}
```

Don't lower a rule's severity or leave a file out of `biome.json` to get one case through. The files left out today either implement the shared piece or hold colours as data. If the same exception comes up twice, the system probably needs a variant or a shared piece. Browser checks have no exceptions: fix the page, or change the assertion if the behaviour was meant to change.

### When a bug comes back

1. If a shared piece causes it, fix it there, not in the page that showed it. Look for other places with the same bug.
2. Add the cheapest check that would have caught it: a lint rule for something visible in the source, a Node test for a calculation or markup, a browser check for something that only shows when rendered, such as position, size, touch or zoom. Put a browser check in the shared helpers so every post gets it.
3. See the check fail on the old code before you trust it.
4. Make a lint rule an error only if the pattern is always wrong. If it is sometimes right, make it a warning.
5. If only a person can judge it, add a line to the section of this file it belongs to.

### Adding a shared piece

This covers a new component, a new variant and a new part for figures.

1. **Look for it first**, in the Figures table, `src/components/ui/`, `src/registry/` and `/dev/visualization`. Prefer a variant or a prop to a new component. Keep a drawing in its post until a second one needs it.
2. **Put it in the right place.** shadcn primitives and their variants go in `src/components/ui/`, house components in `src/registry/`, and parts for figures in `src/registry/visualization/`. It takes values and callbacks as props and knows nothing about the page. A figure's model goes in its own `.ts` file, so Node can test it.
3. **Build it from the system**: tokens or inks, the type scale, a spoken name, keyboard access and reduced motion. If a dashboard will use it, it can't load KaTeX.
4. **Show it.** A part for figures gets an example on `/dev/visualization` with its longest label and its first and last values. A house component or variant is shown on the page that needs it.
5. **Test it.** Test its maths and markup in Node. For a part for figures, operate the new example in `showcase()` in `tests/browser/figures.py`, by pointer and keyboard. If the example is a new numbered figure, also raise two counts in `showcase()`: the `range()` of the loop that calls `painted()` on each figure's labels, and the last argument of `shoot()`, which takes the screenshots. A variant shown inside an existing figure changes neither. No test notices if you skip this.
6. **Document it** here, in the Figures table or under Components. If it replaces something people write by hand, point a lint rule at it.
7. **Look at it** in both themes, at 320, 390, 768 and 1280px, with the keyboard alone and with reduced motion. Then go down the last column of the table above.
