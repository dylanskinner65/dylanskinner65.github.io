import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useTheme } from "../hooks/ThemeContext";
import {
	oneDark,
	oneLight,
	SyntaxHighlighter,
} from "../lib/syntaxHighlighting";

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
	{ card: string; title: string; marker: string; sign: string }
> = {
	bad: {
		card: "border-destructive/20 bg-destructive/5",
		title: "text-destructive",
		marker: "text-destructive",
		sign: "−",
	},
	good: {
		card: "border-emerald-500/20 bg-emerald-500/5",
		title: "text-emerald-700 dark:text-emerald-400",
		marker: "text-emerald-600 dark:text-emerald-400",
		sign: "+",
	},
	neutral: {
		card: "",
		title: "text-muted-foreground",
		marker: "text-muted-foreground",
		sign: "•",
	},
};

function ComparePanel({ label, tone, kind = "code", lang, code }: CompareSide) {
	const { resolvedTheme } = useTheme();
	const t = TONE[tone];

	return (
		<Card className={cn("gap-0 overflow-hidden py-0", t.card)}>
			<CardHeader className="border-b px-4 py-3 [.border-b]:pb-3">
				<CardTitle
					className={cn(
						"font-mono text-[11px] font-medium uppercase tracking-wider",
						t.title,
					)}
				>
					{label}
				</CardTitle>
			</CardHeader>
			<CardContent className="px-0">
				{kind === "list" ? (
					<ul className="m-0 list-none space-y-2 p-4">
						{code
							.split("\n")
							.map((line) => line.trim())
							.filter(Boolean)
							.map((item) => (
								<li key={item} className="flex gap-2 text-xs">
									<span className={cn("font-bold", t.marker)}>{t.sign}</span>
									{item}
								</li>
							))}
					</ul>
				) : (
					<SyntaxHighlighter
						language={lang}
						style={resolvedTheme === "dark" ? oneDark : oneLight}
						customStyle={{
							padding: "1rem",
							background: "transparent",
							margin: 0,
							fontSize: "0.75rem",
							lineHeight: "1.7",
							overflowX: "auto",
							maxWidth: "100%",
						}}
						// The global bare-element `code` rule paints an opaque background
						// that `not-prose` does not scope away; left alone, it stripes each
						// wrapped line. className is restated because codeTagProps replaces
						// the default `language-*` class.
						codeTagProps={{
							className: `language-${lang}`,
							style: { background: "transparent" },
						}}
					>
						{code}
					</SyntaxHighlighter>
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
