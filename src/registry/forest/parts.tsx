import { Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { seeds } from "@/registry/forest/model";
import { useSession } from "@/registry/forest/session";
import { Stepper } from "@/registry/visualization/controls";

const link = {
	type: "button",
	variant: "link",
	size: "sm",
	className: "h-11 px-1 text-xs @xs:text-sm",
} as const;

export function NewForest() {
	const { state, restart } = useSession();
	return (
		<Button
			{...link}
			onClick={() => restart((state.example + 1) % seeds.length)}
		>
			<Shuffle aria-hidden="true" />
			New forest
		</Button>
	);
}

/** Steps through one forest, then offers another. */
export function ForestSteps({
	finish,
	...steps
}: {
	value: number;
	max: number;
	onChange: (n: number) => void;
	previous: string;
	next: string;
	/** The name of the button that skips to the last step. */
	finish: string;
}) {
	return (
		<Stepper {...steps} min={1} restart="Step through">
			{steps.value === steps.max ? (
				<NewForest />
			) : (
				<Button {...link} onClick={() => steps.onChange(steps.max)}>
					{finish}
				</Button>
			)}
		</Stepper>
	);
}
