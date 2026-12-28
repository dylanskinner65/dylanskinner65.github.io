/**
 * The address of a section, worked out from its heading alone. The article
 * renderer puts it on the heading (`src/registry/rehype-heading-ids.ts`), and
 * the writing map links to it without loading the article.
 *
 * `text` is the heading as written, with its TeX. Markdown's own marks don't
 * count, so `**Data**` and `Data` are the same. The prefix keeps clear of ids
 * written by hand, such as `gini-index`. `nth` tells apart headings that read
 * the same in one article. Words never have two hyphens between them, so a
 * second "Results" can't take the id of a heading called "Results 2".
 */
export function headingId(text: string, nth = 1): string {
	const slug = text
		// Commands that only change how TeX looks.
		.replace(/\\(?:text|math)[a-z]*|\\operatorname/g, "")
		.replace(/[*_`'’]/g, "")
		.toLowerCase()
		.match(/[\p{L}\p{N}]+/gu)
		?.join("-");
	return `section-${slug ?? ""}${nth > 1 ? `--${nth}` : ""}`;
}
