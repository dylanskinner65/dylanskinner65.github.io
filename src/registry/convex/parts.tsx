import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
export const fmt = (v: number, n = 2) => String(+v.toFixed(n));
export const action = (label: ReactNode, fn: () => void, disabled = false) => (
	<Button size="sm" className="h-11" onClick={fn} disabled={disabled}>
		{label}
	</Button>
);
