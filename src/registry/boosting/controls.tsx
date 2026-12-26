import { Stepper as Steps } from "@/registry/visualization/controls";

export function Stepper({
	round,
	max,
	update,
	stumps = false,
}: {
	round: number;
	max: number;
	update: (n: number) => void;
	stumps?: boolean;
}) {
	return (
		<Steps
			value={round}
			min={stumps ? 1 : 0}
			max={max}
			onChange={update}
			text={`Round ${round}${stumps ? ` of ${max}` : ""}`}
			previous={stumps ? "Previous stump" : "Previous round"}
			next={stumps ? "Next stump" : "Add tree"}
			slider={stumps ? undefined : "Boosting round"}
		/>
	);
}
