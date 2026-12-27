# Design-system lint rules

These Biome GritQL rules enforce the parts of [`DESIGN.md`](../../DESIGN.md) that can be read from source code. They run with `npm run lint`, on staged files before a commit, and in the PR check. Each message starts with the rule's name, then says what to use instead.

An **error** fails the lint. A **warning** shows up but doesn't fail it. A rule only warns where the same code can be right, so read the case before changing it.

## The rules

### Figures

| Rule | Flags | Use instead |
|---|---|---|
| `no-foreign-object` | `<foreignObject>`, in JSX or `createElement` | `PlotLabel`, or `MathLabel` inside a `Drawing` |
| `no-raw-plot-text` | SVG `<text>` | `Label` for words, `MathLabel` or `PlotLabel` for maths |
| `no-small-plot-labels` | A label `size` or `fontSize` below 12px, written as a number, `px` or `rem` | 12 or more, or less text |
| `no-raw-figure-controls` | A visible `<input type="range">`, or `role="slider"` | `Slider`, `Stepper`, `DragHandle`, or `Scrubber` in a dashboard |
| `no-raw-figure-choices` | `<select>`, radio buttons, `radiogroup` or `listbox` in a figure | `Options` or `BarOptions` |
| `no-undersized-figure-controls` | A control in a figure under 44px, including a `Button` with no height of its own | `h-11` or `size-11` |
| `no-custom-rotation` | A 3D view kept by hand (`useState` for `yaw`, `tilt` or `rotation`), a slider named "Rotate…", or a context that shares rotation or playback between figures | `useRotation`, `RotationHandle` and `RotationControls`, once in each figure |
| `no-custom-chart-colours` | `--chart-*` and `--illustration-*` by hand; `var(--primary)` and the like as a `fill` or `stroke`, in an attribute or a `style`; named or short hex colours inside braces | The inks in `visualization/colors.ts` |
| `no-direct-katex` | Importing `katex` or `rehype-katex` | `Tex`, `MathText`, `PlotLabel` or `rehypeMath` |

### Everywhere

| Rule | Flags | Use instead |
|---|---|---|
| `no-raw-colour` | Hex values and colour functions | A token |
| `no-palette-colour` | `text-red-500`, `bg-white` | A token class |
| `no-one-off-type` | `text-[11px]`, wide tracking, `uppercase`, extra-bold | The type scale |
| `no-effects` | Shadows, blur, `animate-ping` | A border |
| `no-restyled-components` | Visual classes on `Card`, `CardTitle`, `Badge`, `Button` | A variant |
| `no-raw-buttons` | A button or link with a filled Button's look. **Warns** on an outline Button's look | `Button`, with `outline` or `flat-outline` for a bordered one, or `Button asChild` around a link |
| `no-arbitrary-spacing` | Padding, margin, gap or scroll margin in raw `px`, `rem` or `em` | A spacing step |
| `no-custom-focus-styles` | A focus ring in another colour or width; `focus:` where `focus-visible:` is meant. **Warns** when the outline is removed and nothing on the element replaces it | `focus-visible:outline-2 focus-visible:outline-ring` |
| `no-undersized-controls` | **Warns** on a button or select under 32px, the small Button's height | A Button size, or `min-h-11` |
| `no-custom-animations` | One-off keyframes and timing, movement on hover, loops and inline animation that ignore reduced motion, SVG `<animate>`, animation libraries. **Warns** on `element.animate()` | A colour transition, `Spinner`, `Skeleton`, `motion-safe:` or `calm()` |
| `no-duplicate-primitives` | UI and chart libraries outside `components/ui`; raw `<textarea>`, `<kbd>`, `<dialog>`, text inputs, and hand-made tabs, menus and dialogs. **Warns** on a local component with a shared one's name | The shared component |

## Where they run

`biome.json` sets the scope of each rule. New features and new post folders are covered without changing it.

- **All of `src/`** except `src/components/ui/`, which holds the shadcn primitives. This is the scope of 11 of the 20 rules. The other nine differ as follows.
- **`no-raw-plot-text`, `no-raw-figure-controls`, `no-custom-chart-colours` and `no-direct-katex`** also cover `src/components/ui/`. Each skips only the files that implement its replacement:

  | Rule | Skips |
  |---|---|
  | `no-raw-plot-text` | `visualization/drawing.tsx` |
  | `no-raw-figure-controls` | `visualization/controls.tsx`, `interaction.tsx`, `scrubber.tsx` |
  | `no-custom-chart-colours` | `visualization/colors.ts` |
  | `no-direct-katex` | `registry/tex.tsx`, `registry/rehype-math.ts`, and `main.tsx` for the stylesheet |

- **`no-duplicate-primitives`** also skips `src/registry/visualization/`, where shared pieces are defined.
- **`no-custom-rotation`, `no-raw-figure-choices` and `no-undersized-figure-controls`** run on figures only: `src/registry/<post>/`, `src/registry/visualization/`, `src/registry/figure-*.tsx` and the showcase in `src/app/routes/dev/`. Dashboards keep native selects, because `Options` loads KaTeX. The rest of the site uses the Button sizes, which are 32 to 40px.
- **`no-raw-colour`** also skips two files whose data is colours: the NHL team colours and the topic colours on the writing map.

## Exceptions

Silence one rule on one element, and say why:

```tsx
// biome-ignore lint/plugin/no-custom-focus-styles: the row around this button shows the ring, through has-focus-visible.
className="focus-visible:outline-none"
```

Between JSX elements, write it as `{/* biome-ignore … */}`. For a rule about an attribute, put the comment on the line above that attribute. Biome fails a comment with no reason and warns about one that no longer does anything.

Don't add a path to `biome.json` for a single exception. If the same exception comes up twice, the design system is probably missing a variant or a shared piece.

These exceptions exist today:

| File | Rule | Why |
|---|---|---|
| `nhl/components/hockey-rink.tsx` | `no-custom-chart-colours` | A 3% tint cools the ice; it isn't a data series |
| `nhl/components/ice-team.tsx` | `no-custom-focus-styles` | The whole row shows the ring |

Two patterns pass without a comment:

- **A keyboard-only range.** Something the pointer drags still needs a range input for the keyboard. It passes when it has a plain `sr-only` class and an `aria-label` or `aria-labelledby` that isn't blank. It fails when it is always disabled, hidden, inert, `aria-hidden` or out of the tab order. `disabled={false}` and a state such as `disabled={busy}` pass.
- **A raw button that isn't dressed as a Button.** Rows, tabs, chips and targets over a drawing are fine.

## What the rules can't see

- **Classes and values built elsewhere.** The rules read code as written. Heights are read from Tailwind steps, `px` and `rem`, with 1rem as 16px, not from `em`, `calc()` or `var()`. They don't follow a variable, a spread, a computed size or a renamed import. A shared class string such as `const control = "…"` is checked for spacing, focus colour and motion, but not for height or a missing focus ring.
- **Markdown, HTML and CSS.** Biome doesn't run them on posts, so an inline `<svg>` in a post can hold raw `<text>`. `src/**/*.css` isn't checked either.
- **Canvas and WebGL.** Text and colour drawn from code aren't checked.
- **Rendered size and position.** A control with no height of its own can still be too small. `npm run test:figures` measures targets, labels and overlaps.
- **A rotation or a pause passed between figures as a prop**, or a 3D view kept in a state called `angle`, which is often a value in the maths. `npm run test:figures` checks that the showcase and Gradient Descent turn on their own.
- **Whether `calm()` is respected** by code that moves marks from state or `requestAnimationFrame`.

Some decisions need a person, so no rule claims them: whether a figure is clear, whether a raw button should become `Options`, whether a compact `<table>` should be the shared `Table`, whether an off-list step such as `gap-2.5` looks right, and whether a caption says what matters.

## Adding or changing a rule

1. Write `lint/design/<rule>.grit`. Start the message with `Design system (<rule>):`, then what is wrong, what to use and the DESIGN.md section.
2. Add `fixtures/<rule>/bad.tsx` and `fixtures/<rule>/good.tsx`. End each bad case with `expect: <rule>`, or `expect: <rule> (warning)`. Put the near misses in `good.tsx`. Fixtures still have to pass Biome's own rules, except two about ARIA that `no-raw-figure-controls/bad.tsx` breaks on purpose.
3. Add it to `biome.json`, and add a probe and its scope to `tests/design-lint.test.mjs`.
4. Run `npm run lint` and `node --test tests/design-lint.test.mjs`. The site should have no new findings; if it has many, the rule is too broad.

In GritQL, put a condition on a `contains` match inside its own `where`. Outside, only the first match is tested, so `size={small ? 14 : 8}` would pass.
