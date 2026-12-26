import { SplitBar } from "@/features/nhl/components/split-bar";

export interface StatRowProps {
	label: string;
	homeVal: number;
	awayVal: number;
}

export function StatRow({ label, homeVal, awayVal }: StatRowProps) {
	return (
		<tr className="relative text-sm [&>*]:pt-3 [&>*]:pb-2.5">
			<td
				className="text-left font-mono tabular-nums"
				style={{ color: "var(--away)" }}
			>
				{awayVal}
			</td>
			<th scope="row" className="text-center font-normal">
				{label}
				<SplitBar
					away={awayVal}
					home={homeVal}
					className="absolute inset-x-0 bottom-0 h-1 bg-muted"
				/>
			</th>
			<td
				className="text-right font-mono tabular-nums"
				style={{ color: "var(--home)" }}
			>
				{homeVal}
			</td>
		</tr>
	);
}
