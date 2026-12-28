import { Check, Copy } from "lucide-react";
import { type ComponentProps, useCallback, useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * Copies `text` and says so for two seconds. Pass a `label` when "Copy" alone
 * doesn't say what is copied. The result is then spoken too, and so is a
 * failure.
 */
export function CopyButton({
	text,
	label,
	size = "xs",
}: {
	text: string;
	label?: string;
	size?: ComponentProps<typeof Button>["size"];
}) {
	const [result, setResult] = useState<"copied" | "failed" | null>(null);

	const copy = useCallback(async () => {
		try {
			await navigator.clipboard.writeText(text);
			setResult("copied");
		} catch (err) {
			console.error("Failed to copy text: ", err);
			setResult("failed");
		}
		setTimeout(() => setResult(null), 2000);
	}, [text]);

	const words =
		result === "copied"
			? "Copied"
			: result && label
				? "Couldn’t copy"
				: (label ?? "Copy");

	return (
		<>
			<Button
				type="button"
				variant="muted"
				size={size}
				className={label ? "max-lg:min-h-11" : undefined}
				onClick={copy}
			>
				{result === "copied" ? <Check className="text-success" /> : <Copy />}
				{words}
			</Button>
			{label && (
				<span role="status" className="sr-only">
					{result && words}
				</span>
			)}
		</>
	);
}
