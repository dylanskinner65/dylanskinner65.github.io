import { createContext, type ReactNode, useContext, useState } from "react";

const original = { spread: 1, gap: 1 };
type Experiment = typeof original;
const Context = createContext<{
	experiment: Experiment;
	change: (patch: Partial<Experiment>) => void;
	reset: () => void;
} | null>(null);

// Only the experiment, ANOVA table and F test share the hypothetical heights.
// The R walkthrough always uses the published observations.
export function AnovaSession({ children }: { children: ReactNode }) {
	const [experiment, set] = useState(original);
	const change = (patch: Partial<Experiment>) =>
		set((prev) => ({ ...prev, ...patch }));
	return (
		<Context value={{ experiment, change, reset: () => set(original) }}>
			{children}
		</Context>
	);
}

export function useExperiment() {
	const session = useContext(Context);
	if (!session) throw new Error("Missing ANOVA article session");
	return session;
}
