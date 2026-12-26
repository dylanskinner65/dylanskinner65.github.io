import { cn } from "@/lib/utils";

const on = true;
export const series = "var(--illustration-3)"; // expect: no-custom-chart-colours

export const fixtures = (
	<svg aria-hidden="true">
		<circle fill="var(--chart-2)" />
		{/* expect: no-custom-chart-colours */}
		<circle className="fill-chart-4" />
		{/* expect: no-custom-chart-colours */}
		<circle className={cn("stroke-1", on && "stroke-chart-1/50")} />
		{/* expect: no-custom-chart-colours */}
		<path stroke="var(--muted-foreground)" />
		{/* expect: no-custom-chart-colours */}
		<path stroke={on ? "var(--primary)" : "none"} />
		{/* expect: no-custom-chart-colours */}
		<circle fill={"red"} />
		{/* expect: no-custom-chart-colours */}
		<circle fill={on ? "none" : "#abc"} />
		{/* expect: no-custom-chart-colours */}
		<path style={{ fill: "var(--primary)" }} />
		{/* expect: no-custom-chart-colours */}
		<path style={{ stroke: on ? "var(--foreground)" : "none" }} />
		{/* expect: no-custom-chart-colours */}
		<path style={{ fill: on ? "red" : "none" }} />
		{/* expect: no-custom-chart-colours */}
		<path style={{ stroke: on ? "none" : "#abc" }} />
		{/* expect: no-custom-chart-colours */}
		<stop style={{ stopColor: "var(--input)" }} />
		{/* expect: no-custom-chart-colours */}
	</svg>
);
