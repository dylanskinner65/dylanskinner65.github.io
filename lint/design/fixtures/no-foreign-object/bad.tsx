import { createElement } from "react";

export const fixtures = (
	<svg aria-hidden="true">
		<foreignObject width={40} height={20}>
			<span>w</span>
		</foreignObject>
		{/* expect: no-foreign-object */}
		<foreignObject />
		{/* expect: no-foreign-object */}
		{createElement("foreignObject", { width: 40 })}
		{/* expect: no-foreign-object */}
	</svg>
);

export const imperative = () =>
	document.createElementNS("http://www.w3.org/2000/svg", "foreignObject"); // expect: no-foreign-object
