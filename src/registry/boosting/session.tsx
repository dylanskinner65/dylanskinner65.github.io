import { createContext, type ReactNode, useContext, useState } from "react";

const initial = { point: 17, round: 2 };
type State = typeof initial;
const Context = createContext<
	(State & { update: (changes: Partial<State>) => void }) | null
>(null);

export function BoostingSession({ children }: { children: ReactNode }) {
	const [state, setState] = useState(initial);
	function update(changes: Partial<State>) {
		setState((old) => ({ ...old, ...changes }));
	}
	return <Context value={{ ...state, update }}>{children}</Context>;
}
export function useBoosting() {
	const state = useContext(Context);
	if (!state) throw new Error("Missing boosting article session");
	return state;
}
