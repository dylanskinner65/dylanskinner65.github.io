import { Faces, Weights } from "@/registry/boosting/classification";
import { Links } from "@/registry/boosting/links";
import { Ensemble, Residuals } from "@/registry/boosting/regression";

export type BoostingView =
	| "index"
	| "residuals"
	| "ensemble"
	| "rate"
	| "weights"
	| "faces";
export default function Boosting({ view }: { view: BoostingView }) {
	switch (view) {
		case "index":
			return <Links />;
		case "residuals":
			return <Residuals />;
		case "ensemble":
			return <Ensemble />;
		case "rate":
			return <Ensemble compare />;
		case "weights":
			return <Weights />;
		case "faces":
			return <Faces />;
	}
}
