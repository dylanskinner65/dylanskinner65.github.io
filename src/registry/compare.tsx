import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Code } from "@/registry/code";
import { green, pencil, rose } from "@/registry/visualization/colors";

export type CompareTone = "bad" | "good" | "neutral";
export type CompareKind = "code" | "list";

export interface CompareSide {
	label: string;
	tone: CompareTone;
	kind?: CompareKind;
	lang: string;
	code: string;
}

// The sign says which side is which, so that colour is never the only cue. It
// takes an ink, as the status colours are under 4.5:1 on these cards.
const TONE: Record<
	CompareTone,
	{ card: "bad" | "good" | "default"; ink: string; sign: string }
> = {
	bad: { card: "bad", ink: rose, sign: "−" },
	good: { card: "good", ink: green, sign: "+" },
	neutral: { card: "default", ink: pencil, sign: "•" },
};

function ComparePanel({ label, tone, kind = "code", lang, code }: CompareSide) {
	const t = TONE[tone];
	const sign = (
		<span className="font-bold" style={{ color: t.ink }}>
			{t.sign}
		</span>
	);

	return (
		<Card size="flush" variant={t.card}>
			<CardHeader className="border-b px-4 py-3 [.border-b]:pb-3">
				<div className="flex gap-2 text-sm font-medium text-foreground">
					{/* A list has its signs on the items. */}
					{kind === "code" && sign}
					<p>{label}</p>
				</div>
			</CardHeader>
			<CardContent className="px-0">
				{kind === "list" ? (
					<ul className="m-0 list-none space-y-2 p-4">
						{code
							.split("\n")
							.map((line) => line.trim())
							.filter(Boolean)
							.map((item) => (
								<li key={item} className="flex gap-2 text-sm leading-relaxed">
									{sign}
									{item}
								</li>
							))}
					</ul>
				) : (
					<Code language={lang} label={label} size="sm">
						{code}
					</Code>
				)}
			</CardContent>
		</Card>
	);
}

export function Compare({
	left,
	right,
}: {
	left: CompareSide;
	right: CompareSide;
}) {
	return (
		<div className="not-prose my-12 grid grid-cols-1 gap-4 sm:grid-cols-2">
			<ComparePanel {...left} />
			<ComparePanel {...right} />
		</div>
	);
}
