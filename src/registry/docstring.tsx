import { ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import {
	createElement,
	type createElementProps,
	type SyntaxHighlighterProps,
} from "react-syntax-highlighter";

type Rows = Parameters<NonNullable<SyntaxHighlighterProps["renderer"]>>[0];

/** The first and last line of a Python docstring, counting from zero. */
export function docstringLines(code: string) {
	const lines = code.split("\n");
	const first = lines.findIndex((line) => line.trimStart().startsWith('"""'));
	if (first < 0) return null;
	const oneLine =
		lines[first].trim().length > 3 && /"""\s*$/.test(lines[first]);
	const last = oneLine
		? first
		: lines.findIndex((line, i) => i > first && line.includes('"""'));
	return last < 0 ? null : { first, last };
}

/**
 * Code with its docstring folded behind a button. The code block's copy button
 * still copies all of it.
 */
export function FoldedDocstring({
	rows,
	stylesheet,
	useInlineStyles,
	first,
	last,
}: Rows & { first: number; last: number }) {
	const [open, setOpen] = useState(false);
	const id = useId();
	const draw = (nodes: createElementProps["node"][], from: number) =>
		nodes.map((node, i) =>
			createElement({
				node,
				stylesheet,
				useInlineStyles,
				key: `line-${from + i}`,
			}),
		);
	return (
		<>
			{draw(rows.slice(0, first), 0)}
			<button
				type="button"
				aria-expanded={open}
				aria-controls={id}
				onClick={() => setOpen(!open)}
				className="flex min-h-11 cursor-pointer select-none items-center gap-1 rounded-md pr-2 pl-[2ch] font-sans text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
			>
				<ChevronRight
					aria-hidden="true"
					className={`size-4 ${open ? "rotate-90" : ""}`}
				/>
				{open ? "Hide" : "Show"} docstring
			</button>
			<span id={id} hidden={!open}>
				{draw(rows.slice(first, last + 1), first)}
			</span>
			{draw(rows.slice(last + 1), last + 1)}
		</>
	);
}
