import { isValidElement, type ReactElement, type ReactNode } from "react";

type Mark = "dot" | "ring" | "square" | "diamond" | "dash" | "dots";
export type LegendItem = [
	color: string,
	label: string,
	/** A shape, or the chart's own glyph as an <svg>. A line if there is none. */
	mark?: Mark | ReactElement,
];

/** A series' mark at text size: a shape, or a line if there is no mark. */
export function Swatch({ color, mark }: { color: string; mark?: Mark }) {
	return (
		<svg width="17" height="14" className="shrink-0" aria-hidden="true">
			{mark === "square" ? (
				<rect x={4} y={2} width={10} height={10} rx={1} fill={color} />
			) : mark === "dot" ? (
				<circle cx={8} cy={7} r={4.5} fill={color} />
			) : mark === "ring" ? (
				<circle
					cx={8}
					cy={7}
					r={4}
					fill="none"
					stroke={color}
					strokeWidth={2.2}
				/>
			) : mark === "diamond" ? (
				<path
					d="M8 1L14 7L8 13L2 7Z"
					fill="none"
					stroke={color}
					strokeWidth={1.5}
					strokeDasharray="3 2"
				/>
			) : (
				<path
					d="M0 7H17"
					stroke={color}
					strokeWidth="2.5"
					strokeDasharray={
						mark === "dash" ? "4 3" : mark === "dots" ? "2.5 2.5" : undefined
					}
				/>
			)}
		</svg>
	);
}

/**
 * Names every series. Series also differ in shape or dash, not only colour.
 * It doesn't load KaTeX, so pass `renderLabel={math}` when a label has maths.
 */
export function Legend({
	items,
	renderLabel,
	compact,
}: {
	items: readonly LegendItem[];
	renderLabel?: (label: string) => ReactNode;
	/** For a caption row: 12px text at every width, and no space around it. */
	compact?: boolean;
}) {
	return (
		<div
			className={`flex flex-wrap items-center justify-center gap-y-1 text-xs text-muted-foreground ${compact ? "gap-x-2" : "my-1 min-h-9 gap-x-2 @xs:gap-x-5 @lg:text-sm"}`}
		>
			{items.map(([color, label, mark]) => (
				<span key={label} className="inline-flex items-center gap-1">
					{isValidElement(mark) ? mark : <Swatch color={color} mark={mark} />}
					{renderLabel?.(label) ?? label}
				</span>
			))}
		</div>
	);
}
