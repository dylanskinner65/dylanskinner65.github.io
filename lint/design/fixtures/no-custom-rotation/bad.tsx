import { createContext, useRef, useState } from "react";

export const RotationContext = createContext(null); // expect: no-custom-rotation
export const Motion = createContext({ on: true }); // expect: no-custom-rotation
export const PlaybackSession = createContext<boolean | null>(null); // expect: no-custom-rotation

export function useView() {
	const [yaw, setYaw] = useState(32); // expect: no-custom-rotation
	const [rotation, setRotation] = useState({ x: 0, y: 0 }); // expect: no-custom-rotation
	const [tilt] = useState<number>(29); // expect: no-custom-rotation
	const spin = useRef(0); // expect: no-custom-rotation
	return { yaw, setYaw, rotation, setRotation, tilt, spin };
}

export const fixtures = (
	<div>
		<input
			type="range"
			aria-label="Rotate surface"
			className="sr-only"
			min={0}
			max={360}
		/>
		{/* expect: no-custom-rotation */}
		<Slider name="Rotation" value={0} max={360} step={1} onChange={turn} />
		{/* expect: no-custom-rotation */}
		<Slider label={"Tilt"} value={0} max={90} step={1} onChange={turn} />
		{/* expect: no-custom-rotation */}
	</div>
);
