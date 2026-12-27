---
name: blog-writing-style
description: Preserve Dylan Skinner's voice when drafting, editing or reviewing his technical blog posts. Compare new prose with the original article and related writing, especially for math and ML explainers. Use for editorial work and voice checks, not general website copy or changes confined to chart code.
---

# Editing Dylan's writing

Start with the author's version of the post. Keep the passages that already explain the idea well. For a visual redesign, write the transitions the figures need and leave unrelated prose alone. Separate corrections to the mathematics from changes in style.

## Read for voice

- Follow one concrete example through the algebra. In the MLE post, each head contributes a factor, then the exponent becomes the number of heads. After the derivation, return to what that number meant for the coin.
- Use “we” to work something out with the reader. Dylan often introduces a formula with “Recall that” or “Doing this gives us” and lets the equation finish the sentence. Read across the display break.
- Keep personal asides in context. “Working with … will be a little hairy” earns its place because the next line introduces a simpler notation. Repeating the phrase elsewhere would turn it into a mannerism.
- The original math posts usually contain zero or one direct question in the body. A prediction that a reader can test often belongs in the figure. Keep a question in the prose when it motivates the next step.
- Preserve the author's first-person experience and level of certainty. Never invent a memory, opinion or achievement. Check the assumptions behind claims before polishing them.

## Compare the prose

Run from the site root, replacing the example path with the draft.

```sh
python3 .agents/skills/blog-writing-style/scripts/voice.py src/content/blog/mle.md --changes
```

The script reads local Git history at `167e1ba`, before the interactive redesigns, and leaves the target slug out of the nine-post math reference set. For a recent revision pass the actual earlier file via `--original old.md`. For a shallow checkout or another genre, supply comparable author-written Markdown files via `--peers first.md second.md`. For a new post with no original, review the entire draft. Keep all samples local.

“Parts” counts prose sentences and fragments at paragraph breaks. The median is prose words per part. “We/1k” counts we, us and our per thousand words. Short parts have nine words or fewer. Code, figures, headings and equations are excluded. A § stands for omitted inline math or code. Edited sentences count in full. Read captions, controls and equations separately.

Inspect the new or revised passages first. Check any large change in length, question frequency, or collective language against the surrounding paragraphs. Read the opening and the transition out of the derivation aloud. Keep a difference that serves comprehension. Avoid optimizing to a numerical target or reporting an authorship probability. When reporting a voice review, show one specific editorial decision and call out any passage that still needs Dylan's judgment.
