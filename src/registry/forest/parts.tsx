import { Shuffle } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { FigureFrame } from "@/registry/figure-frame";
import { seeds } from "@/registry/forest/model";
import { useSession } from "@/registry/forest/session";
import { Mark } from "@/registry/tree/drawing";
import { blue, rose } from "@/registry/visualization/colors";

export function Frame(
	props: Omit<ComponentProps<typeof FigureFrame>, "resetLabel">,
) {
	return (
		<FigureFrame
			{...props}
			resetLabel={
				props.number === 5 ? "Reset digit example" : "Reset forest example"
			}
		/>
	);
}
export function NewForest({
	finish,
}: {
	finish?: { label: string; click: () => void };
}) {
	const { state, restart } = useSession();
	return (
		<Button
			type="button"
			variant="link"
			size="sm"
			className="h-11 px-1 text-xs @xs:text-sm"
			onClick={
				finish?.click ?? (() => restart((state.example + 1) % seeds.length))
			}
		>
			{finish ? (
				finish.label
			) : (
				<>
					<Shuffle aria-hidden="true" />
					New forest
				</>
			)}
		</Button>
	);
}

export function Steps({
	count,
	total,
	verb,
	finish,
	update,
}: {
	count: number;
	total: number;
	verb: string;
	finish: string;
	update: (n: number) => void;
}) {
	const done = count === total;
	return (
		<div className="flex items-center justify-between gap-1 mt-3">
			<Button
				type="button"
				className="h-11 px-3"
				onClick={() => update(done ? 1 : count + 1)}
			>
				{done ? "Step through" : verb}
			</Button>
			<NewForest
				finish={
					done ? undefined : { label: finish, click: () => update(total) }
				}
			/>
		</div>
	);
}

export function Dot({
	value,
	large = false,
}: {
	value: boolean;
	large?: boolean;
}) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			className={large ? "size-6" : "size-2.5"}
		>
			<Mark x={12} y={12} r={12} attack={value} fill={value ? rose : blue} />
		</svg>
	);
}
