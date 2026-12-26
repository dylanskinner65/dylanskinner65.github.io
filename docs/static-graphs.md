# Static graph images

The graphs and diagrams that are still images, and which ones would gain from being interactive. The interactive figures are listed by the `:::` directives in each post, and their rules are in [`DESIGN.md`](../DESIGN.md) under Figures.

Paths are under `public/media/blog/<post>/` or `public/media/projects/<project>/`. Photos, logos and decorative GIFs are left out.

**Worth** says how much a reader would gain from an interactive version:
**high** means the text asks the reader to imagine something moving, **some** means a better picture would help, and **none** means the image is fine or a figure already covers it.

## Blog posts

| Post | Image | What it shows | Worth | Follow-up |
|---|---|---|---|---|
| unconstrained-opt | `example-plot.png` | Surface and contours of −4x² − 2y² | high | Reuse the terrain from Gradient Descent |
| unconstrained-opt | `rosenbrock.png`, `rosen-point.png` | The Rosenbrock valley and its minimum at (1, 1) | high | Same terrain, with the optimizer's path to the minimum |
| convex-linear-opt-cvxpy | `graph-problem.png` | A directed graph with six nodes and a cost on each edge | high | `Drawing` with a `MathLabel` on each edge. Let the reader build a route and compare it with the solver's |
| braids | `figure1.png` … `figure11.png` | Braids, closure, braid words, Reidemeister III, conjugation and stabilization | high | One braid drawing that takes a word, with a `Stepper` through each move. Covers most of the eleven |
| intro-to-knots | `figure1.png` … `figure3.png` | The first knots, isotopic knots and the Reidemeister moves | some | A `Stepper` for each move |
| slice-surface-genus | `manifold-examp.webp`, `figure2.png` … `figure6.png`, `figure7.jpeg` | Surfaces, genus, and cross sections of a slice surface | some | `figure6` and `figure7` are already steps, so a `Slider` through the cross sections fits |
| random-forests | `confusion-matrix.png` | Test predictions by true and predicted digit | some | A matrix that opens the misread digits. Figure 5 has the digits already |
| feature-selection-l1-aic | `model-summary-result-1.png` … `-4.png` | statsmodels output as features are dropped | some | Use tables for the text. A chart of AIC at each step would show the point |
| one-factor-anova-r | Six PNGs | RStudio tables and console output | some | Use tables and code blocks for the text. The tree heights by group would make a good dot plot |
| ppo | `ppo-algorithm.png` | Pseudocode | some | Set it as text. The clipped objective would make a good plot, but the post has no image of it |
| gradient-descent | `func1.png`, `func1.gif`, `func2.gif`, `func2a.gif`, `func3.gif` | The test function and a run of each method | none | Figures 1 to 3 cover them. These are the notebook's own output, with a coefficient of 13 |
| kernel-density-estimation | `bincomparison.png` | Eight histograms with 3 to 50 bins | none | Figure 1 covers it |
| kernel-density-estimation | `kernels.png` | The four kernels | none | Figures 2 and 3 cover them |
| kernel-density-estimation | `uniform-`, `triangular-`, `epanechnikov-` and `gaussian-kernel.png` | Each kernel at four bandwidths | none | Figure 3 covers them |
| decision-trees | `decision-tree-image.png` | scikit-learn's own drawing of the final tree | none | It is the output of the code above it. The diagrams show the same tree |
| random-forests | `sample-digits.png` | Four digits from the dataset | none | Figure 5 shows more of them |
| gradient-boosting | `few-faces.png` | Four faces from the dataset | none | Figure 5 shows the predictions |

These posts have no static graphs: agents-are-just-a-while-loop, aic-bic, choosing-an-agent-framework, linear-regression, mdp-bo, mle, pandas-the-basics, prompting-an-agent, tools-as-ux-for-the-model and xgboost.

prime-spiral embeds `prime-spiral-graph.html`, a page exported from Plotly. It is interactive, but it sits outside the design system: its own fonts, colours and controls, and no dark theme. Redrawing it with `Canvas` is a good follow-up, since the post is about zooming in and out.

## Projects

| Project | Image | What it shows | Worth | Follow-up |
|---|---|---|---|---|
| labor-dynamics | `results-lur-1.png` … `-5.png` | Employed, unemployed and retired people over time, one image per set of parameters | high | One `Plot` with a `Slider` for each parameter replaces all five |
| labor-dynamics | `blue-vs-white2.png`, `bad-paramenters.png` | The predator and prey model of two kinds of work | high | The same figure with the second model |
| nhl-predictor | `good-xgb-example.png`, `good-xgb-example-2.png`, `good-bayesian-example.png` | Win probability through a game | some | The live NHL page draws this chart already |
| nhl-predictor | `pca-tsne-umap-sim-act.webp` | Simulated and real games in three projections | some | A scatter with one `Options` row |
| nhl-predictor | `dag.png`, `algo.png` | The model's graph and the simulation's pseudocode | none | Text for the pseudocode |
| causal-inference | `figure1.png`, `figure2.png` | Two causal graphs | some | Pick two nodes and show which paths are open |
| pitch-predictor | `sampled-dists.png` | Sampled and real pitch mix for four pitchers | some | A bar chart with a choice of pitcher |
| pitch-predictor | `test-acc-deep-linear.png`, `test-acc-for-transformer.png` | Loss and accuracy while training | some | Both models in one `Plot` |
| deep-knots-rl | `2-5.png` … `8-14.png` | Reward while training, one image per range of crossings | some | One `Plot` with a choice of range replaces all eleven |
| deep-knots-rl | `intro-knots.png`, `result-moves1.png` … `result-moves4.png` | Knots, and the moves the agent found | high | The braid drawing above, with a `Stepper` through the moves |

## Where to start

1. **A braid drawing.** Braids, Intro to Knots and Deep Knots would all use it.
2. **The labor model.** Seven images become one figure, and the maths is a small set of equations.
3. **The optimization surfaces.** Gradient Descent already draws a surface like these.
