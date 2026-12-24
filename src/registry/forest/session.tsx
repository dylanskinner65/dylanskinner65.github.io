import { createContext, type ReactNode, useContext, useState } from "react";

const initial = {
	example: 0,
	tree: 0,
	split: "",
	trace: false,
	draws: 6,
	votes: 5,
	patient: 3,
};
type State = typeof initial;
const Context = createContext<{
	state: State;
	update: (patch: Partial<State>) => void;
	restart: (example?: number) => void;
} | null>(null);

export function ForestSession({ children }: { children: ReactNode }) {
	const [state, setState] = useState(initial);
	function update(patch: Partial<State>) {
		setState((old) => ({ ...old, ...patch }));
	}
	function restart(example = 0) {
		setState({ ...initial, example });
	}
	return <Context value={{ state, update, restart }}>{children}</Context>;
}

export function useSession() {
	const session = useContext(Context);
	if (!session) throw new Error("Missing forest article session");
	return session;
}
