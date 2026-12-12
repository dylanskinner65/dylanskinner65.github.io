export interface StatRowProps {
	label: string;
	homeVal: number;
	awayVal: number;
}

export function StatRow({ label, homeVal, awayVal }: StatRowProps) {
	const total = homeVal + awayVal;
	const homePct = total > 0 ? (homeVal / total) * 100 : 50;
	const awayPct = total > 0 ? (awayVal / total) * 100 : 50;

	return (
		<div className="space-y-1 py-2">
			<div className="flex justify-between items-center text-sm">
				<span className="font-mono" style={{ color: "var(--away)" }}>
					{awayVal}
				</span>
				<span>{label}</span>
				<span className="font-mono" style={{ color: "var(--home)" }}>
					{homeVal}
				</span>
			</div>
			<div className="flex h-1 gap-0.5" aria-hidden="true">
				<div style={{ width: `${awayPct}%`, backgroundColor: "var(--away)" }} />
				<div style={{ width: `${homePct}%`, backgroundColor: "var(--home)" }} />
			</div>
		</div>
	);
}
