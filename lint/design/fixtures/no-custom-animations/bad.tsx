import { motion } from "framer-motion"; // expect: no-custom-animations

export const spin = "animate-spin"; // expect: no-custom-animations
export const pop = (el: HTMLElement) => el.animate([{ opacity: 0 }], 200); // expect: no-custom-animations (warning)

export const fixtures = (
	<div>
		<motion.p>a</motion.p>
		<p className="animate-[wiggle_1s_infinite]">a</p>
		{/* expect: no-custom-animations */}
		<p className="transition-colors duration-[437ms]">a</p>
		{/* expect: no-custom-animations */}
		<p className="hover:-translate-y-1">a</p>
		{/* expect: no-custom-animations */}
		<p className="group-hover:scale-105">a</p>
		{/* expect: no-custom-animations */}
		<p className="size-4 animate-pulse">a</p>
		{/* expect: no-custom-animations */}
		<p style={{ animation: "wiggle 1s" }}>a</p>
		{/* expect: no-custom-animations */}
		<svg aria-hidden="true">
			<circle r={4}>
				<animate attributeName="r" values="4;8" dur="1s" />
			</circle>
		</svg>
		{/* expect: no-custom-animations */}
	</div>
);
