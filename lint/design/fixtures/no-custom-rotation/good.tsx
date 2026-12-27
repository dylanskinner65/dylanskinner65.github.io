import { createContext, useState } from "react";

// A session shares data, such as one sample, between figures.
export const Session = createContext<{ sample: number } | null>(null);

export function TurningFigure() {
	const rotation = useRotation({ initialAngle: 32, initialTilt: 29 });
	const { angle, tilt } = rotation;
	// A direction in the maths, not a view of a drawing.
	const [angleOfStep, setAngle] = useState(45);
	const [angle2, setAngle2] = useState(45);
	const [tilted, setTilted] = useState(true);
	const [playing, setPlaying] = useState(false);
	return (
		<div>
			<Surface angle={angle} tilt={tilt} flat={!tilted} />
			<RotationHandle rotation={rotation} name="Rotate surface" />
			<RotationControls rotation={rotation} />
			<Slider
				label="Direction"
				value={angleOfStep}
				max={360}
				step={1}
				onChange={setAngle}
			/>
			<Slider
				name="Angle"
				value={angle2}
				max={360}
				step={1}
				onChange={setAngle2}
			/>
			<input type="checkbox" aria-label="Show the tilt" />
			<button type="button" onClick={() => setTilted(!tilted)}>
				Top view
			</button>
			<button type="button" onClick={() => setPlaying(!playing)}>
				Play
			</button>
		</div>
	);
}
