import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { runnerImport } from "vite";

const {
	module: { fitInlineCamera },
} = await runnerImport("./src/features/latent/utils/inline-camera.ts");
const { chunks } = JSON.parse(
	readFileSync(new URL("../public/latent/layout.json", import.meta.url)),
);
const positions = Float32Array.from(chunks.flatMap((c) => c.p));

test("the writing map keeps all dots inside the frame as it rotates", () => {
	const alphas = new Float32Array(chunks.length).fill(1);
	for (const [w, h] of [
		[288, 202],
		[358, 251],
		[831, 384],
	]) {
		const camera = new PerspectiveCamera(45, w / h, 0.1, 50);
		for (let i = 0; i < 24; i++) {
			camera.position.setFromSphericalCoords(
				3.3,
				Math.PI / 2 + 0.2,
				1.3 + (i * Math.PI) / 12,
			);
			camera.lookAt(0, 0, 0);
			const focal = fitInlineCamera(camera, positions, alphas, h);
			assert.ok(Number.isFinite(focal) && focal > 0);
			let width = 0,
				height = 0;
			for (const chunk of chunks) {
				const p = new Vector3(...chunk.p).project(camera);
				width = Math.max(width, Math.abs(p.x));
				height = Math.max(height, Math.abs(p.y));
			}
			assert.ok(width <= 1 - 20 / w && height <= 1 - 20 / h);
			if (i === 0) assert.ok(Math.max(width, height) > 0.8);
		}
	}
});

test("focusing a cluster ignores dimmed outliers and remains finite between filters", () => {
	const camera = new PerspectiveCamera(45, 1.4, 0.1, 50);
	camera.position.set(0, 0, 3.3);
	const dots = new Float32Array([0, 0, 0, 0, 1, 0]);
	const all = fitInlineCamera(camera, dots, [1, 1], 250);
	const focused = fitInlineCamera(camera, dots, [1, 0.1], 250);
	assert.ok(focused > all && Number.isFinite(focused));
	assert.equal(fitInlineCamera(camera, dots, [0.1, 0.1], 250), focused);
});

test("the camera eases past the picking threshold when a topic fades", () => {
	const camera = new PerspectiveCamera(45, 1.4, 0.1, 50);
	camera.position.set(0, 0, 3.3);
	const dots = new Float32Array([0, 0, 0, 0, 1, 0]);
	const fit = (alpha) =>
		fitInlineCamera(camera, dots, new Float32Array([1, alpha]), 250);
	const visible = fit(0.5);
	assert.ok(Math.abs(fit(0.499) - visible) < 0.01);
	assert.ok(visible < fit(0.4) && fit(0.4) < fit(0.1));
});
