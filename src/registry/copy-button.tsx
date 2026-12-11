import { Check, Copy } from "lucide-react";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";

/** Copies `text` and says so for two seconds. */
export function CopyButton({ text }: { text: string }) {
	const [copied, setCopied] = useState(false);

	const copy = useCallback(async () => {
		try {
			await navigator.clipboard.writeText(text);
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch (err) {
			console.error("Failed to copy text: ", err);
		}
	}, [text]);

	return (
		<Button
			variant="ghost"
			size="xs"
			onClick={copy}
			className="font-mono text-[11px] text-muted-foreground"
		>
			{copied ? <Check className="text-emerald-500" /> : <Copy />}
			{copied ? "Copied" : "Copy"}
		</Button>
	);
}
