---
name: blog-illustration
description: Design or refresh article-specific SVG line art for Dylan Skinner’s blog. Use when adding a post, illustrating a post or selecting homepage writing on dylanskinner.dev, or when reviewing blog artwork in light and dark themes.
---

# Illustrate a post

Work from the site root. Find the article in `src/content/blog/<slug>.md`, read it, and identify one concrete question it answers. Check the figures, equations and examples. Choose an idea you can explain in a sentence that mentions something specific to this article.

## Use the original five as references

Open `public/media/blog/<slug>/illustration.svg` for the relevant examples. These are the actual published drawings.

| Slug | Drawing | What to borrow |
| --- | --- | --- |
| prompting-an-agent | Compass and broken trail | A familiar object for an abstract decision |
| ppo | Clipped objective | A single meaningful bend, with dashed guides |
| slice-surface-genus | Trefoil | Clear crossings and negative space |
| gradient-descent | Contours and a descending path | A sequence the eye can follow |
| random-forests | Three pines | Related shapes with a rhythm of different scales |

Compare with other posts on the same topic. Give the new article a distinct silhouette. Check that the diagram is mathematically defensible and that a reader can recognize the idea at 56 pixels.

## Sketch and compare

Unless a drawing is already chosen, sketch three different ideas as small, hand-authored SVGs in a temporary directory. Try a visual metaphor, a diagram derived from the article and a playful notebook sketch. Vary the idea as well as the composition. For an autonomous batch, compare the concepts yourself and finish the strongest one per post.

Use this structure. The site colors the group through `currentColor`.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 72">
  <g id="art" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M10 58L56 22H79" />
  </g>
</svg>
```

- Keep a transparent canvas with a few units of breathing room on all sides. Aim for a centered visual weight. Leave out labels, frames, shadows and background tiles.
- Draw with paths and simple geometric shapes. Use sparse solid dots, light hatching or dashed guides. Use `var(--background, white)` only for small knockouts at overlaps. For interwoven paths like the trefoil, layer wider strokes with narrow knockouts to distinguish crossings. Avoid external references, scripts, CSS blocks, fonts and raster images.
- Keep the artwork static. It is decorative beside a real text link. Keep essential information in the text.

Run the following with the post slug and candidate paths substituted.

```sh
art=.agents/skills/blog-illustration/scripts/art.py
python3 "$art" sheet --out /tmp/choices.html --slug "$slug" /tmp/metaphor.svg /tmp/diagram.svg /tmp/sketch.svg
```

Inspect both themes at compact and enlarged sizes alongside the five references. Check line contrast, crossings, clipping and whether two designs look interchangeable. Show the comparison and recommend a favorite with a short reason. Use the author's choice when supplied.

## Publish and verify

1. Save the chosen SVG as `public/media/blog/<slug>/illustration.svg`. Keep working files out of the repository.
2. For a homepage feature, update `src/content/selected-writing.json` with the slug, a short title and a one-sentence question the post really answers. Leave the list alone for an ordinary post.
3. Run `python3 "$art" check`, then `python3 "$art" sheet --out /tmp/writing.html` for the complete collection. Review the new drawing next to neighboring posts. Check the actual page in both themes at phone and desktop widths, including keyboard focus and long titles.
4. Run the site's tests and production build. Include the visual comparison and verification results when handing off the change.
