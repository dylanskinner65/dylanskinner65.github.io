import { MathUtils, type PerspectiveCamera, Vector3 } from "three";

export const DIM_ALPHA = 0.1;
export const PICK_ALPHA = 0.5;

/**
 * Frame the lit dots as the map turns. In camera space each point's screen
 * offset is its x/y divided by its depth, multiplied by the focal length.
 * Keep a small margin for the dots and limit magnification on tight groups.
 */
export function fitInlineCamera(
	camera: PerspectiveCamera,
	positions: Float32Array,
	alphas: Float32Array,
	height: number,
) {
	camera.updateMatrixWorld();
	const point = new Vector3();
	let extent = 0;
	for (let i = 0; i < alphas.length; i++) {
		// Keep every selectable dot in frame. Fade out its influence on the
		// camera as it dims so a group of outliers cannot cause a sudden zoom.
		const weight = MathUtils.smoothstep(alphas[i], DIM_ALPHA, PICK_ALPHA);
		if (!weight) continue;
		point.fromArray(positions, i * 3).applyMatrix4(camera.matrixWorldInverse);
		const span = Math.max(Math.abs(point.x) / camera.aspect, Math.abs(point.y));
		extent = Math.max(extent, (span * weight) / -point.z);
	}
	const focal = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
	const usable = Math.max(1, height / 2 - 12);
	camera.zoom = extent ? Math.min(2, usable / (extent * focal)) : 2;
	camera.updateProjectionMatrix();
	return focal * camera.zoom;
}
