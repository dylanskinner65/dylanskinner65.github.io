import {
	type ReactNode,
	type SVGProps,
	useEffectEvent,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import {
	type Box,
	curve,
	type Strand as Path,
	type XY,
} from "@/registry/tree/layout";
import type { Patient } from "@/registry/tree/model";
import {
	blue,
	ink,
	paper,
	pencil,
	rose,
} from "@/registry/visualization/colors";
import { Label } from "@/registry/visualization/drawing";
import type { LegendItem } from "@/registry/visualization/legend";
import { MathLabel } from "@/registry/visualization/plot-label";
import { clamp } from "@/registry/visualization/scale";

// Colour and shape always mean the outcome: a rose circle had a heart attack,
// a blue square did not. Questions, Yes/No labels and traced routes are ink.
export const outcomes: LegendItem[] = [
	[rose, "Heart attack", "dot"],
	[blue, "No heart attack", "square"],
];

/** The outcome mark. An unknown outcome is a dashed diamond, so it reads as neither. */
export function Mark({
	x,
	y,
	r,
	attack,
	...style
}: {
	x: number;
	y: number;
	r: number;
	attack: boolean | null;
} & SVGProps<SVGPathElement>) {
	if (attack === null) {
		const d = r * 1.32;
		return (
			<path
				d={`M${x} ${y - d}L${x + d} ${y}L${x} ${y + d}L${x - d} ${y}Z`}
				strokeLinejoin="round"
				{...style}
			/>
		);
	}
	const corner = attack ? r : Math.min(4, r / 2.2);
	return (
		<path
			d={`M${x - r + corner} ${y - r}h${2 * (r - corner)}a${corner} ${corner} 0 0 1 ${corner} ${corner}v${2 * (r - corner)}a${corner} ${corner} 0 0 1 ${-corner} ${corner}h${-2 * (r - corner)}a${corner} ${corner} 0 0 1 ${-corner} ${-corner}v${-2 * (r - corner)}a${corner} ${corner} 0 0 1 ${corner} ${-corner}Z`}
			{...style}
		/>
	);
}

export type TokenState = "full" | "new" | "ghost" | "unseen";
/** A patient: the outcome mark with their number over it. */
export function Token({
	patient,
	at: [x, y],
	r,
	state = "full",
	opacity,
	covered = false,
}: {
	patient: Patient;
	at: XY;
	r: number;
	state?: TokenState;
	opacity?: number;
	/** Behind a question. The number is HTML, so it would show through. */
	covered?: boolean;
}) {
	const { attack, id } = patient;
	const color = attack === null ? ink : attack ? rose : blue;
	const open = state === "ghost" || attack === null;
	const text = (fill: string) =>
		!covered && (
			<MathLabel
				x={x}
				y={y}
				size={clamp(r * 1.28, 12, 16)}
				color={fill}
				opacity={opacity}
			>{`\\mathbf{${id}}`}</MathLabel>
		);
	if (state === "unseen") return text(pencil);
	return (
		<g opacity={opacity}>
			{state === "new" && attack !== null && (
				<Mark
					x={x}
					y={y}
					r={r + 3.25}
					attack={attack}
					fill="none"
					stroke={ink}
					strokeWidth={1.5}
				/>
			)}
			<Mark
				x={x}
				y={y}
				r={open ? r - 0.75 : r}
				attack={attack}
				fill={open ? paper : color}
				stroke={open ? color : "none"}
				strokeWidth={1.5}
				strokeOpacity={state === "ghost" ? 0.6 : 1}
				strokeDasharray={attack === null ? "4 2.5" : undefined}
			/>
			{text(attack === null ? ink : open ? pencil : paper)}
		</g>
	);
}

export function Question({
	box: { x, y, w, h },
	active = false,
	children,
}: {
	box: Box;
	active?: boolean;
	children: string;
}) {
	return (
		<g>
			<rect
				x={x - w / 2}
				y={y}
				width={w}
				height={h}
				rx={8}
				fill="var(--card)"
				stroke={active ? ink : pencil}
				strokeWidth={1.5}
			/>
			<Label x={x} y={y + h / 2} size={w > 140 ? 16 : 15} weight={600}>
				{`${children}?`}
			</Label>
		</g>
	);
}

/** A branch of the tree. The lit one is where a patient went. */
export function Branch({ d, lit = false }: { d: string; lit?: boolean }) {
	return (
		<path
			d={d}
			fill="none"
			stroke={lit ? ink : pencil}
			strokeOpacity={lit ? 1 : 0.6}
			strokeWidth={lit ? 2.75 : 1.5}
			strokeLinecap="round"
		/>
	);
}

/** One patient's path through the questions, in the colour of their outcome. */
export function Strand({
	path,
	attack,
	width = 2,
	opacity = 0.68,
}: {
	path: Path;
	attack: boolean | null;
	width?: number;
	opacity?: number;
}) {
	return (
		<g
			data-strand={path.id}
			fill="none"
			stroke={attack ? rose : blue}
			strokeWidth={width}
			strokeOpacity={opacity}
			strokeLinecap="round"
		>
			{path.lines.map((line) => (
				<path key={line.from[1]} d={curve(line)} />
			))}
		</g>
	);
}

/** How many patients in a group had each outcome. */
export function Tally({
	x,
	y,
	yes,
	no,
}: {
	x: number;
	y: number;
	yes: number;
	no: number;
}) {
	return (
		<g>
			<Mark x={x - 28} y={y} r={4.5} attack fill={rose} />
			<MathLabel x={x - 14} y={y} color={ink}>{`\\mathbf{${yes}}`}</MathLabel>
			<Mark x={x + 12.5} y={y} r={4.5} attack={false} fill={blue} />
			<MathLabel x={x + 27} y={y} color={ink}>{`\\mathbf{${no}}`}</MathLabel>
		</g>
	);
}

/** Moves its child along a path once, then calls `done`. */
export function Traveler({
	d,
	done,
	children,
}: {
	d: string;
	done: () => void;
	children: (at: XY) => ReactNode;
}) {
	const path = useRef<SVGPathElement>(null);
	const [at, setAt] = useState<XY | null>(null);
	const finish = useEffectEvent(done);
	useLayoutEffect(() => {
		let frame = 0;
		const start = performance.now();
		function tick(now: number) {
			const line = path.current;
			if (!line) return;
			const t = clamp((now - start) / 850, 0, 1);
			const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
			const { x, y } = line.getPointAtLength(line.getTotalLength() * eased);
			setAt([x, y]);
			if (t < 1) frame = requestAnimationFrame(tick);
			else finish();
		}
		tick(start);
		return () => cancelAnimationFrame(frame);
	}, []);
	return (
		<>
			<path ref={path} d={d} fill="none" />
			{at && children(at)}
		</>
	);
}

/** Whether a question hides the middle of a token that passes behind it. */
export const behind = ([x, y]: XY, boxes: readonly (Box | undefined)[]) =>
	boxes.some(
		(box) =>
			box &&
			Math.abs(x - box.x) < box.w / 2 &&
			y > box.y - 7 &&
			y < box.y + box.h + 7,
	);
