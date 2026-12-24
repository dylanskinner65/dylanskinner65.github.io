import {
	outOfBag,
	type TreeNode,
	tally,
	treeNumbers,
} from "@/registry/forest/model";
import { Dot, Frame, NewForest } from "@/registry/forest/parts";
import { useSession } from "@/registry/forest/session";
import { Key } from "@/registry/tree/drawing";
import { outcome, patients } from "@/registry/tree/model";

const dash = (
	<span className="inline-block w-3 border-t-2 border-muted-foreground/80" />
);
export function OutOfBag({ trees }: { trees: TreeNode[] }) {
	const {
		state: { patient },
		restart,
		update,
	} = useSession();
	const rows = patients.map((p) => ({ p, votes: outOfBag(trees, p) }));
	const { p, votes } = rows[patient - 1];
	const { result } = tally(votes);
	const eligible = votes.flatMap((v, i) => (v === null ? [] : [String(i + 1)]));
	const single = eligible.length === 1;
	const caption = (
		<>
			{single ? "Only tree" : "Trees"}{" "}
			{new Intl.ListFormat("en").format(eligible)} left patient {patient} out of
			training.{" "}
			{result === null
				? "The vote is tied."
				: `${single ? "Its prediction" : "The majority vote"} of “${outcome(result).toLowerCase()}” ${result === p.attack ? "matches" : "differs from"} the recorded outcome.`}{" "}
			Choose another row to see which votes count.
		</>
	);
	return (
		<Frame
			number={4}
			title="Which votes count?"
			caption={caption}
			reset={restart}
		>
			<Key>
				<span className="inline-flex items-center gap-1">{dash} In sample</span>
			</Key>
			<div className="mt-4 mb-3 grid grid-cols-[1.35fr_repeat(5,1fr)] items-center justify-items-center text-xs">
				<span className="text-muted-foreground pb-2">Patient</span>
				{treeNumbers.map((number) => (
					<span key={number} className="text-muted-foreground pb-2">
						Tree {number}
					</span>
				))}
				{rows.map(({ p, votes }) => (
					<button
						type="button"
						key={p.id}
						aria-pressed={p.id === patient}
						className="col-span-full grid min-h-11 w-full grid-cols-subgrid justify-items-center items-center border-b hover:bg-muted aria-pressed:bg-accent aria-pressed:rounded-md aria-pressed:border-transparent aria-pressed:text-primary focus-visible:outline-2 focus-visible:outline-ring cursor-pointer text-sm @lg:min-h-12"
						onClick={() => update({ patient: p.id })}
					>
						<span>
							<span className="sr-only">Patient </span>
							{p.id}
						</span>
						{votes.map((v, i) => (
							<span key={treeNumbers[i]} className="flex items-center">
								<span className="sr-only">
									Tree {i + 1}, {v === null ? "in sample" : outcome(v)}.{" "}
								</span>
								{v === null ? dash : <Dot value={v} large />}
							</span>
						))}
					</button>
				))}
			</div>
			<div className="flex flex-wrap items-center justify-between gap-1 py-2 text-xs @sm:text-sm">
				<strong>Patient {patient}</strong>
				<span className="text-muted-foreground">
					Recorded outcome · {outcome(!!p.attack)}
				</span>
			</div>
			<div className="flex items-center justify-between gap-2">
				<div className="flex flex-wrap gap-2 text-xs @sm:text-sm">
					{votes.map(
						(v, i) =>
							v !== null && (
								<span
									key={treeNumbers[i]}
									className="inline-flex items-center gap-1"
								>
									<Dot value={v} />
									{eligible.length > 2 ? "T" : "Tree "}
									{i + 1}
								</span>
							),
					)}
				</div>
				<NewForest />
			</div>
		</Frame>
	);
}
