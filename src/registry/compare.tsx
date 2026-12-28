import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Code } from "@/registry/code";

export type CompareTone = "bad" | "good" | "neutral";
export type CompareKind = "code" | "list";

export interface CompareSide {
	label: string;
	tone: CompareTone;
	kind?: CompareKind;
	lang: string;
	code: string;
}

const TONE: Record<
	CompareTone,
	{
		card: "bad" | "good" | "default";
		title: string;
		marker: string;
		sign: string;
	}
> = {
	bad: {
		card: "bad",
		title: "text-destructive",
		marker: "text-destructive",
		sign: "−",
	},
	good: {
		card: "good",
		title: "text-success",
		marker: "text-success",
		sign: "+",
	},
	neutral: {
		card: "default",
		title: "text-muted-foreground",
		marker: "text-muted-foreground",
		sign: "•",
	},
};

function ComparePanel({ label, tone, kind = "code", lang, code }: CompareSide) {
	const t = TONE[tone];

	return (
		<Card size="flush" variant={t.card}>
			<CardHeader className="border-b px-4 py-3 [.border-b]:pb-3">
				<p
					className={cn(
						"text-sm font-medium",
						kind === "list" ? "text-foreground" : t.title,
					)}
				>
					{label}
				</p>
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
									<span className={cn("font-bold", t.marker)}>{t.sign}</span>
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
