import { memo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Code } from "@/registry/code";
import { CopyButton } from "@/registry/copy-button";
import { docstringLines, FoldedDocstring } from "@/registry/docstring";
import { renderNotebook } from "@/registry/notebook";

interface CodeBlock {
	lang: string;
	label: string;
	code: string;
}

interface CodeTabsProps {
	blocks: CodeBlock[];
	/** Search-param key for this instance's active tab, so multiple tab
	 * groups on one page don't flip together. Defaults to the classic
	 * "lang" key used by the single-group case. */
	paramKey?: string;
	wrap?: boolean;
	notebook?: boolean;
	/** Start with the docstring folded. Copying still includes it. */
	foldDocstring?: boolean;
}

const DEFAULT_LANG = "python";
const DEFAULT_QUERY_PARAM = "lang";

export function CodeTabs({
	blocks,
	paramKey = DEFAULT_QUERY_PARAM,
	wrap = false,
	notebook = false,
	foldDocstring = false,
}: CodeTabsProps) {
	const [searchParams, setSearchParams] = useSearchParams();

	// The active language lives in the URL, so a link can pick the tab
	const requested = searchParams.get(paramKey) || DEFAULT_LANG;
	const activeBlock = blocks.find((b) => b.lang === requested) || blocks[0];

	const selectLang = useCallback(
		(lang: string) => {
			setSearchParams(
				(prev) => {
					if (lang === DEFAULT_LANG) {
						prev.delete(paramKey);
					} else {
						prev.set(paramKey, lang);
					}
					return prev;
				},
				{ replace: true },
			);
		},
		[setSearchParams, paramKey],
	);

	if (!activeBlock) return null;

	return (
		<TabbedCode
			blocks={blocks}
			activeBlock={activeBlock}
			onSelect={selectLang}
			wrap={wrap}
			notebook={notebook}
			foldDocstring={foldDocstring}
		/>
	);
}

/**
 * Kept apart from the address, which changes with every link to a section.
 * Highlighting all the code in a post again would hold up the jump.
 */
const TabbedCode = memo(function TabbedCode({
	blocks,
	activeBlock,
	onSelect,
	wrap,
	notebook,
	foldDocstring,
}: Required<Omit<CodeTabsProps, "paramKey">> & {
	activeBlock: CodeBlock;
	onSelect: (lang: string) => void;
}) {
	const { resolvedTheme } = useTheme();

	const renderer = (code: string) => {
		if (notebook) return renderNotebook;
		const lines = foldDocstring && docstringLines(code);
		return lines
			? (rows: Parameters<typeof renderNotebook>[0]) => (
					<FoldedDocstring {...rows} {...lines} />
				)
			: undefined;
	};

	return (
		<Card size="flush" className="not-prose my-12">
			<Tabs value={activeBlock.lang} onValueChange={onSelect} className="gap-0">
				<div className="flex items-center justify-between gap-2 border-b bg-muted/50 p-1.5">
					<TabsList className="bg-transparent">
						{blocks.map((block) => (
							<TabsTrigger
								key={block.lang}
								value={block.lang}
								className="font-mono text-xs"
							>
								{block.label}
							</TabsTrigger>
						))}
					</TabsList>
					<CopyButton
						text={
							notebook
								? activeBlock.code.split("\n>>> ")[0].trim()
								: activeBlock.code.trim()
						}
					/>
				</div>
				{blocks.map((block) => (
					// The panel only holds code, which is a tab stop if it scrolls.
					<TabsContent key={block.lang} value={block.lang} tabIndex={undefined}>
						<Code
							language={block.lang}
							renderer={renderer(block.code.trim())}
							wrap={wrap}
						>
							{block.code.trim()}
						</Code>
					</TabsContent>
				))}
			</Tabs>
		</Card>
	);
});
