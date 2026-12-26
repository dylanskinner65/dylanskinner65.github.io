import { defaultFilter } from "cmdk";
import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { Slider } from "@/registry/visualization/controls";

const set = () => {};
export const Tabs = 3;
export const filter = defaultFilter;

/** Named for what is different. */
function BandwidthSlider({ value }: { value: number }) {
	return (
		<Slider label="Width" value={value} max={2} step={0.1} onChange={set} />
	);
}

export function Field(props: ComponentProps<"input">) {
	return <input {...props} />;
}

export const fixtures = (
	<div>
		<Tooltip>
			<Input aria-label="Name" />
		</Tooltip>
		<BandwidthSlider value={1} />
		<input type="checkbox" aria-label="Histogram" />
		<input type="radio" name="horizon" aria-label="Pregame" />
		<table>
			<tbody>
				<tr>
					<td>a compact table keeps its own padding</td>
				</tr>
			</tbody>
		</table>
		<details>
			<summary>How it works</summary>
		</details>
		<p role="status">Loading</p>
	</div>
);
