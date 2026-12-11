export interface StatRowProps {
	label: string;
	homeVal: number;
	awayVal: number;
	homeColor: string;
	awayColor: string;
}

export function StatRow({
	label,
	homeVal,
	awayVal,
	homeColor,
	awayColor,
}: StatRowProps) {
	const total = homeVal + awayVal;
	const homePct = total > 0 ? (homeVal / total) * 100 : 50;
	const awayPct = total > 0 ? (awayVal / total) * 100 : 50;

	return (
		<div className="space-y-1.5 py-2.5 border-b border-foreground/5 last:border-0">
			<div className="flex justify-between items-center text-xs md:text-sm font-bold">
				<span className="tabular-nums font-semibold transition-all">
					{homeVal}
				</span>
				<span className="text-muted-foreground text-xs select-none">
					{label}
				</span>
				<span className="tabular-nums font-semibold transition-all">
					{awayVal}
				</span>
			</div>
			<div className="h-2 w-full rounded-full bg-foreground/5 flex overflow-hidden select-none">
				<div
					className="h-full rounded-l transition-all duration-300"
					style={{ width: `${homePct}%`, backgroundColor: homeColor }}
				/>
				<div
					className="h-full rounded-r transition-all duration-300"
					style={{ width: `${awayPct}%`, backgroundColor: awayColor }}
				/>
			</div>
		</div>
	);
}
