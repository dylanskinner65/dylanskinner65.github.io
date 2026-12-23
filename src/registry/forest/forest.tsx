import { Digits } from "@/registry/forest/digits";
import { Grow } from "@/registry/forest/grow";
import { Links } from "@/registry/forest/links";
import { forest, seeds } from "@/registry/forest/model";
import { OutOfBag } from "@/registry/forest/out-of-bag";
import { Sample } from "@/registry/forest/sample";
import { useSession } from "@/registry/forest/session";
import { Vote } from "@/registry/forest/vote";

export type ForestView =
	| "index"
	| "sample"
	| "grow"
	| "vote"
	| "oob"
	| "digits";
const examples = seeds.map(forest);

function PatientExample({ view }: { view: ForestView }) {
	const {
		state: { example, tree },
	} = useSession();
	const trees = examples[example];
	switch (view) {
		case "sample":
			return <Sample root={trees[tree]} />;
		case "grow":
			return <Grow trees={trees} />;
		case "vote":
			return <Vote trees={trees} />;
		case "oob":
			return <OutOfBag trees={trees} />;
	}
}

export default function Forest({ view }: { view: ForestView }) {
	if (view === "index") return <Links />;
	if (view === "digits") return <Digits />;
	return <PatientExample view={view} />;
}
