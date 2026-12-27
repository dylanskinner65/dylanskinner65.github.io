import { useState } from "react";
import { fullMask, models, sample } from "@/registry/criteria/model";
import { Tex } from "@/registry/tex";
import { ink } from "@/registry/visualization/colors";
import { Options, Readouts } from "@/registry/visualization/controls";

export function Scores() {
	const { AIC, BIC } = models[fullMask];
	return (
		<div className="not-prose border-y">
			<Readouts
				items={[
					["AIC", AIC.toFixed(5), ink],
					["BIC", BIC.toFixed(5), ink],
				]}
			/>
		</div>
	);
}

const rows = sample.MedInc.map((_, i) => i);
function Observations({ indices }: { indices: number[] }) {
	return (
		<table
			className="w-full text-right text-sm tabular-nums"
			aria-label="California housing observations"
		>
			<thead>
				<tr className="border-b text-muted-foreground">
					<th className="text-left py-2 font-medium" scope="col">
						Variable
					</th>
					{indices.map((i) => (
						<th scope="col" className="font-medium" key={i}>
							Row <Tex>{i}</Tex>
						</th>
					))}
				</tr>
			</thead>
			<tbody>
				{Object.entries(sample).map(([name, values]) => (
					<tr key={name} className="border-b last:text-primary">
						<th className="text-left font-normal py-1.5" scope="row">
							<code>{name}</code>
						</th>
						{indices.map((i) => (
							<td key={i}>
								<Tex>{values[i]}</Tex>
							</td>
						))}
					</tr>
				))}
			</tbody>
		</table>
	);
}

export function Sample() {
	const [selected, setSelected] = useState(0);
	return (
		<div className="not-prose @container">
			<div className="hidden @xl:block">
				<Observations indices={rows} />
			</div>
			<div className="@xl:hidden">
				<Options
					label="Show row"
					names={rows.map((i) => `$${i}$`)}
					accessibleName={(_, i) => `Row ${i}`}
					active={selected}
					select={setSelected}
				/>
				<Observations indices={[selected]} />
			</div>
		</div>
	);
}
