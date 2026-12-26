import { isValidElement, type ReactElement, type ReactNode } from "react";

type Shape = "dot" | "ring" | "square" | "dash" | "line";
export type LegendItem = [
	color: string,
	label: string,
	/** A shape, or the chart's own glyph as an <svg>. */
	mark?: Shape | ReactElement,
];

function Swatch({ color, shape = "line" }: { color: string; shape?: Shape }) {
	return (
		<svg width="17" height="14" aria-hidden="true">
			{shape === "square" ? (
				<rect x={4} y={2} width={10} height={10} rx={1} fill={color} />
			) : shape === "dot" ? (
				<circle cx={8} cy={7} r={4.5} fill={color} />
			) : shape === "ring" ? (
				<circle
					cx={8}
					cy={7}
					r={4}
					fill="none"
					stroke={color}
					strokeWidth={2.2}
				/>
			) : (
				<path
					d="M0 7H17"
					stroke={color}
					strokeWidth="2.5"
					strokeDasharray={shape === "dash" ? "4 3" : undefined}
				/>
			)}
		</svg>
	);
}

/**
 * Names every series. Series also differ in shape or dash, not only colour.
 * This one doesn't load KaTeX.
 */
export function Legend({
	items,
	renderLabel,
	compact,
}: {
	items: LegendItem[];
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
					{isValidElement(mark) ? mark : <Swatch color={color} shape={mark} />}
					{renderLabel?.(label) ?? label}
				</span>
			))}
		</div>
	);
}
