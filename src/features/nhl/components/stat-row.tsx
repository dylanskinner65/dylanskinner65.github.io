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
				<span
					aria-hidden="true"
					className="absolute inset-x-0 bottom-0 flex h-1 gap-0.5 bg-muted"
				>
					{awayVal > 0 && (
						<span style={{ flex: awayVal, backgroundColor: "var(--away)" }} />
					)}
					{homeVal > 0 && (
						<span style={{ flex: homeVal, backgroundColor: "var(--home)" }} />
					)}
				</span>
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
