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

// Colour and shape always mean the outcome: a rose circle had a heart attack,
// a blue square did not. Questions, Yes/No labels and traced routes are ink.
export const ink = "var(--foreground)";
export const pencil = "var(--muted-foreground)";
export const rule = "var(--input)";
export const rose = "var(--illustration-4)";
export const blue = "var(--illustration-1)";

/** Draw at the measured width, so text stays the same size on every screen. */
export function Canvas({
	max,
	children,
}: {
	max?: number;
	children: (width: number) => ReactNode;
}) {
	const ref = useRef<HTMLDivElement>(null);
	const [width, setWidth] = useState(0);
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		setWidth(el.clientWidth);
		const resize = new ResizeObserver(() => setWidth(el.clientWidth));
		resize.observe(el);
		return () => resize.disconnect();
	}, []);
	return (
		<div
			ref={ref}
			className="relative mx-auto w-full"
			style={{ maxWidth: max }}
		>
			{/* The column can measure near zero before its styles settle. */}
			{width >= 200 && children(width)}
		</div>
	);
}

export function Drawing({
	width,
	height,
	label,
	children,
}: {
	width: number;
	height: number;
	label: string;
	children: ReactNode;
}) {
	return (
		<svg
			role="img"
			aria-label={label}
			viewBox={`0 0 ${width} ${height}`}
			className="block w-full overflow-visible"
			style={{ height }}
		>
			{children}
		</svg>
	);
}

export function Label({
	x,
	y,
	size = 13,
	anchor = "middle",
	color = ink,
	weight = 500,
	mono,
	children,
}: {
	x: number;
	y: number;
	size?: number;
	anchor?: "start" | "middle" | "end";
	color?: string;
	weight?: number;
	mono?: boolean;
	children: ReactNode;
}) {
	return (
		<text
			x={x}
			y={y}
			fontSize={size}
			fontWeight={weight}
			fill={color}
			textAnchor={anchor}
			dominantBaseline="central"
			className={mono ? "font-mono" : undefined}
		>
			{children}
		</text>
	);
}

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
export function Token({
	patient,
	at: [x, y],
	r,
	state = "full",
}: {
	patient: Patient;
	at: XY;
	r: number;
	state?: TokenState;
}) {
	const { attack, id } = patient;
	const color = attack === null ? ink : attack ? rose : blue;
	const open = state === "ghost" || attack === null;
	const text = (fill: string) => (
		<Label x={x} y={y + 0.3} size={r < 13 ? 12 : 13} color={fill} weight={600}>
			{id}
		</Label>
	);
	if (state === "unseen") return text(pencil);
	return (
		<g>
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
				fill={open ? "var(--background)" : color}
				stroke={open ? color : "none"}
				strokeWidth={1.5}
				strokeOpacity={state === "ghost" ? 0.6 : 1}
				strokeDasharray={attack === null ? "4 2.5" : undefined}
			/>
			{text(
				attack === null ? ink : open ? pencil : "var(--primary-foreground)",
			)}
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
			<Label x={x - 14} y={y} weight={600} mono>
				{yes}
			</Label>
			<Mark x={x + 12.5} y={y} r={4.5} attack={false} fill={blue} />
			<Label x={x + 27} y={y} weight={600} mono>
				{no}
			</Label>
		</g>
	);
}

export function Key({
	labels = ["Heart attack", "No heart attack"],
	children,
}: {
	labels?: readonly [string, string];
	children?: ReactNode;
}) {
	return (
		<div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground @lg:text-sm">
			{labels.map((label, i) => (
				<span key={label} className="inline-flex items-center gap-1.5">
					<svg viewBox="0 0 11 11" aria-hidden="true" className="size-2.5">
						<Mark
							x={5.5}
							y={5.5}
							r={5.5}
							attack={i === 0}
							fill={i ? blue : rose}
						/>
					</svg>
					{label}
				</span>
			))}
			{children}
		</div>
	);
}

export const calm = () =>
	window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Moves its children along a path once, then calls `done`. */
export function Traveler({
	d,
	done,
	children,
}: {
	d: string;
	done: () => void;
	children: ReactNode;
}) {
	const path = useRef<SVGPathElement>(null);
	const group = useRef<SVGGElement>(null);
	const finish = useEffectEvent(done);
	useLayoutEffect(() => {
		let frame = 0;
		const start = performance.now();
		function tick(now: number) {
			const line = path.current;
			if (!line) return;
			const t = Math.max(0, Math.min(1, (now - start) / 850));
			const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
			const { x, y } = line.getPointAtLength(line.getTotalLength() * eased);
			group.current?.setAttribute("transform", `translate(${x} ${y})`);
			if (t < 1) frame = requestAnimationFrame(tick);
			else finish();
		}
		tick(start);
		return () => cancelAnimationFrame(frame);
	}, []);
	return (
		<>
			<path ref={path} d={d} fill="none" />
			<g ref={group}>{children}</g>
		</>
	);
}
