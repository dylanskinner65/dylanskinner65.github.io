import { blue, ink, pencil } from "@/registry/visualization/colors";

const on = true;
const topic = 2;
const fill = (name: string) => (name === "rose" ? ink : blue);
/** Not a colour: a setting that shares the name. */
export const layout = { fill: on ? "stretch" : "none", stroke: "solid" };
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
		<path style={{ fill: blue, stroke: on ? ink : "none" }} />
		<path style={{ fill: "var(--card)", stroke: "currentColor" }} />
		<path style={{ fill: id === "win" ? ink : blue, stroke: fill("rose") }} />
		{/* HTML text and surfaces keep the tokens. */}
		<g style={{ color: "var(--primary)", background: "var(--muted)" }} />
	</svg>
);
