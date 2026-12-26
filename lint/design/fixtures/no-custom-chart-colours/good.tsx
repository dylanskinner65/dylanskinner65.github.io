import { blue, ink, pencil } from "@/registry/visualization/colors";

const on = true;
const topic = 2;
const fill = (name: string) => (name === "rose" ? ink : blue);
export const id = "win-chart-1";

export const fixtures = (
	<svg aria-hidden="true">
		<circle fill={blue} stroke={on ? ink : pencil} />
		<circle fill={on ? "none" : blue} stroke="currentColor" />
		{/* A string in a comparison or a call is not a colour. */}
		<circle fill={id === "win" ? ink : blue} />
		<circle fill={fill("rose")} />
		{/* Surfaces and a team's own colour have no ink. */}
		<circle fill="var(--card)" stroke="var(--away)" />
		{/* The topic is chosen by number, not written by hand. */}
		<g style={{ color: `var(--illustration-${topic + 1})` }} />
		<g className="text-primary" />
	</svg>
);
