import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type {
	LatentLayout,
	LatentTrajectory,
} from "@/features/latent/api/data";
import {
	DIM_ALPHA,
	fitInlineCamera,
	PICK_ALPHA,
} from "@/features/latent/utils/inline-camera";
import { cn } from "@/lib/utils";
import { MarkdownText } from "@/registry/markdown-text";

/** One colour per topic, in topics.json order; readable on light and dark. */
export const TOPIC_COLORS = [
	"#6d8bfb", // agents & LLMs
	"#b25800", // reinforcement learning
	"#008f5f", // optimization
	"#f23d66", // trees & boosting
	"#8052c0", // statistics
	"#1daec2", // knots & topology
	"#be9500", // applied ML
];

const REPLAY_MS = 7000;
const HOME_DISTANCE = 3.3;

const vertexShader = /* glsl */ `
	attribute vec3 aColor;
	attribute float aSize;
	attribute float aAlpha;
	uniform float uScale;
	uniform float uPixelRatio;
	uniform float uLight;
	varying vec3 vColor;
	varying float vAlpha;
	void main() {
		vec4 mv = modelViewMatrix * vec4(position, 1.0);
		gl_Position = projectionMatrix * mv;
		float depth = -mv.z;
		// on paper the dots are drawn smaller and crisper, like ink
		gl_PointSize = aSize * uScale * uPixelRatio / depth * mix(1.0, 0.7, uLight);
		// fog: points behind the centre of the map fade out
		float fog = smoothstep(4.6, 2.2, depth);
		vAlpha = aAlpha * mix(mix(0.3, 0.45, uLight), 1.0, fog);
		vColor = aColor;
	}
`;

const fragmentShader = /* glsl */ `
	uniform float uLight;
	varying vec3 vColor;
	varying float vAlpha;
	void main() {
		float d = length(gl_PointCoord - 0.5);
		// dark: a glowing core with a soft halo
		float core = smoothstep(0.27, 0.21, d);
		float halo = smoothstep(0.5, 0.22, d) * 0.28;
		// light: a solid dot with a slightly darker rim and no glow
		float disc = smoothstep(0.42, 0.36, d);
		float rim = smoothstep(0.24, 0.36, d);
		vec3 ink = mix(vColor, vColor * 0.7, rim);
		float a = mix(core + halo, disc * 0.92, uLight) * vAlpha;
		if (a < 0.01) discard;
		gl_FragColor = vec4(mix(vColor, ink, uLight), a);
	}
`;

export interface LatentSpaceProps {
	layout: LatentLayout;
	trajectory?: LatentTrajectory | null;
	/**
	 * Per-section weight in [0, 1]: 1 lights a section, 0 dims it. Null lights
	 * everything (or everything in `focusTopic`).
	 */
	highlight?: Float32Array | null;
	focusTopic?: number | null;
	/** Change to replay the t-SNE run from the start. */
	replayKey?: number;
	/** Allow wheel/pinch zoom (off where the map sits in a scrolling page). */
	zoom?: boolean;
	onSelect?: (chunk: number) => void;
	/** Reading in place is safe on the first tap. Preview before navigating away. */
	selection?: "read" | "navigate" | "inline";
	/** Section being previewed below the inline map. */
	preview?: number | null;
	/** Called when WebGL is unavailable, so the page can show a list instead. */
	onUnsupported?: () => void;
	className?: string;
}

interface Hover {
	chunk: number;
	x: number;
	y: number;
	touch: boolean;
}

export function LatentSpace({
	layout,
	trajectory,
	highlight = null,
	focusTopic = null,
	replayKey = 0,
	zoom = false,
	onSelect,
	selection = "navigate",
	preview = null,
	onUnsupported,
	className,
}: LatentSpaceProps) {
	const mountRef = useRef<HTMLDivElement>(null);
	const statusRef = useRef<HTMLSpanElement>(null);
	const markerRef = useRef<HTMLSpanElement>(null);
	const [hover, setHover] = useState<Hover | null>(null);

	// The render loop reads the latest props through this ref, so prop changes
	// don't rebuild the scene.
	const live = useRef({ highlight, focusTopic, onSelect, replayKey, preview });
	live.current.preview = preview;
	live.current.highlight = highlight;
	live.current.focusTopic = focusTopic;
	live.current.onSelect = onSelect;
	live.current.replayKey = replayKey;

	useEffect(() => {
		const mount = mountRef.current;
		if (!mount) return;
		const inline = selection === "inline";
		const reduceMotion = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;

		let renderer: THREE.WebGLRenderer;
		try {
			renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
		} catch {
			onUnsupported?.();
			return;
		}
		renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
		renderer.setClearColor(0x000000, 0);
		mount.appendChild(renderer.domElement);

		const { chunks, edges } = layout;
		const n = chunks.length;
		const finalPos = new Float32Array(n * 3);
		chunks.forEach((c, i) => {
			finalPos.set(c.p, i * 3);
		});

		const scene = new THREE.Scene();
		const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
		// A broadside view fills the short homepage frame without squashing the map.
		if (inline)
			camera.position.setFromSphericalCoords(
				HOME_DISTANCE,
				Math.PI / 2 + 0.2,
				1.3,
			);
		else camera.position.set(2.2, 1.1, 2.2).setLength(HOME_DISTANCE);

		const controls = new OrbitControls(camera, renderer.domElement);
		controls.enableDamping = true;
		controls.dampingFactor = 0.08;
		controls.enablePan = false;
		controls.enableZoom = zoom;
		controls.minDistance = 1.1;
		controls.maxDistance = 6;
		controls.autoRotate = !reduceMotion && !inline;
		controls.autoRotateSpeed = 0.45;
		// OrbitControls sets touch-action: none on the canvas, which stops a
		// vertical swipe that starts on the map from scrolling the page. Let the
		// browser keep vertical pans; a sideways drag still turns the map. Two
		// fingers zoom the page, unless they zoom the map itself.
		renderer.domElement.style.touchAction = zoom ? "pan-y" : "pan-y pinch-zoom";
		let resumeTimer = 0;
		controls.addEventListener("start", () => {
			controls.autoRotate = false;
			window.clearTimeout(resumeTimer);
		});
		controls.addEventListener("end", () => {
			if (reduceMotion || inline) return;
			resumeTimer = window.setTimeout(() => {
				controls.autoRotate = true;
			}, 5000);
		});

		// points
		const color = new THREE.Color();
		const colors = new Float32Array(n * 3);
		const sizes = new Float32Array(n);
		const alphas = new Float32Array(n).fill(1);
		chunks.forEach((c, i) => {
			color.set(TOPIC_COLORS[c.topic % TOPIC_COLORS.length]);
			colors.set([color.r, color.g, color.b], i * 3);
			sizes[i] = 0.05 + Math.sqrt(c.words) * 0.0032;
		});
		const positions = finalPos.slice();
		const pointGeo = new THREE.BufferGeometry();
		pointGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
		pointGeo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
		pointGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
		pointGeo.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));
		const pointMat = new THREE.ShaderMaterial({
			vertexShader,
			fragmentShader,
			transparent: true,
			depthWrite: false,
			uniforms: {
				uScale: { value: 1 },
				uPixelRatio: { value: renderer.getPixelRatio() },
				uLight: { value: 0 },
			},
		});
		// follow the site theme (data-theme on <html>)
		let light = false;
		const readTheme = () => {
			light = document.documentElement.getAttribute("data-theme") !== "dark";
			pointMat.uniforms.uLight.value = light ? 1 : 0;
		};
		readTheme();
		const themeObserver = new MutationObserver(readTheme);
		themeObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["data-theme"],
		});
		const points = new THREE.Points(pointGeo, pointMat);
		points.frustumCulled = false;
		scene.add(points);

		// constellation lines between nearest neighbours
		const linePos = new Float32Array(edges.length * 6);
		const lineCol = new Float32Array(edges.length * 8);
		const lineGeo = new THREE.BufferGeometry();
		lineGeo.setAttribute("position", new THREE.BufferAttribute(linePos, 3));
		lineGeo.setAttribute("color", new THREE.BufferAttribute(lineCol, 4));
		const lineMat = new THREE.LineBasicMaterial({
			vertexColors: true,
			transparent: true,
			depthWrite: false,
		});
		const lines = new THREE.LineSegments(lineGeo, lineMat);
		lines.frustumCulled = false;
		scene.add(lines);
		const crossDoc = edges.map(([a, b]) => chunks[a].doc !== chunks[b].doc);

		// sizing
		let width = 1;
		let height = 1;
		const resize = () => {
			width = mount.clientWidth || 1;
			height = mount.clientHeight || 1;
			renderer.setSize(width, height, false);
			renderer.domElement.style.width = "100%";
			renderer.domElement.style.height = "100%";
			camera.aspect = width / height;
			// fit the map's unit sphere to the narrower side
			camera.fov =
				width < height
					? 2 *
						Math.atan(Math.tan((45 * Math.PI) / 360) * (height / width)) *
						(180 / Math.PI)
					: 45;
			camera.updateProjectionMatrix();
			pointMat.uniforms.uScale.value =
				height / (2 * Math.tan((camera.fov * Math.PI) / 360));
		};
		resize();
		const ro = new ResizeObserver(resize);
		ro.observe(mount);

		// pause when off-screen or in a background tab
		let visible = true;
		const io = new IntersectionObserver(([e]) => {
			visible = e.isIntersecting;
		});
		io.observe(mount);

		// picking: nearest projected point to the pointer
		const projected = new Float32Array(n * 2);
		const v = new THREE.Vector3();
		let pointer: { x: number; y: number } | null = null;
		let hovered = -1;
		let down: { id: number; x: number; y: number } | null = null;
		let touch = false;
		const local = (e: PointerEvent) => {
			const r = renderer.domElement.getBoundingClientRect();
			return { x: e.clientX - r.left, y: e.clientY - r.top };
		};
		const pick = (p: { x: number; y: number }) => {
			let best = -1;
			let bestD = 18;
			for (let i = 0; i < n; i++) {
				if (alphas[i] < PICK_ALPHA) continue;
				const d = Math.hypot(
					projected[i * 2] - p.x,
					projected[i * 2 + 1] - p.y,
				);
				if (d < bestD) {
					bestD = d;
					best = i;
				}
			}
			return best;
		};
		const setHovered = (i: number) => {
			if (i === hovered) return;
			hovered = i;
			renderer.domElement.style.cursor = i >= 0 ? "pointer" : "grab";
			if (i < 0) setHover(null);
		};
		const onMove = (e: PointerEvent) => {
			const p = local(e);
			if (down && Math.hypot(p.x - down.x, p.y - down.y) > 6) down = null;
			if (e.pointerType === "mouse") {
				touch = false;
				pointer = p;
			}
		};
		const clearPointer = () => {
			down = null;
			pointer = null;
			setHovered(-1);
		};
		const onLeave = (e: PointerEvent) => {
			// Touch sends pointerleave immediately after pointerup. Keep a
			// navigation preview alive until the next tap.
			if (e.pointerType === "mouse") clearPointer();
		};
		const onDown = (e: PointerEvent) => {
			down =
				e.isPrimary && e.button === 0 ? { id: e.pointerId, ...local(e) } : null;
		};
		const onUp = (e: PointerEvent) => {
			if (down?.id !== e.pointerId) return;
			const p = local(e);
			const moved = Math.hypot(p.x - down.x, p.y - down.y);
			down = null;
			if (moved > 6) return;
			const i = pick(p);
			if (
				selection === "navigate" &&
				e.pointerType !== "mouse" &&
				(!touch || i !== hovered)
			) {
				touch = true;
				pointer = p;
				setHovered(i);
				return;
			}
			if (e.pointerType !== "mouse") clearPointer();
			if (i >= 0) live.current.onSelect?.(i);
		};
		const el = renderer.domElement;
		el.addEventListener("pointermove", onMove);
		el.addEventListener("pointerleave", onLeave);
		el.addEventListener("pointerdown", onDown);
		el.addEventListener("pointerup", onUp);
		el.addEventListener("pointercancel", clearPointer);

		// camera flight towards whatever is lit
		const target = new THREE.Vector3();
		let targetDistance = HOME_DISTANCE;
		let litKey = "";

		const frame = trajectory?.frames;
		const iterations = trajectory?.iterations;
		// The inline map opens settled. It only animates on an explicit replay.
		let replayStart = reduceMotion || inline ? -Infinity : performance.now();
		let seenReplayKey = live.current.replayKey;

		let raf = 0;
		let last = performance.now();
		const tick = (now: number) => {
			raf = requestAnimationFrame(tick);
			if (!visible || document.hidden) {
				last = now;
				return;
			}
			const dt = Math.min(0.1, (now - last) / 1000);
			last = now;
			const { highlight: hl, focusTopic: topic } = live.current;

			// replay: interpolate between recorded t-SNE frames
			if (live.current.replayKey !== seenReplayKey) {
				seenReplayKey = live.current.replayKey;
				if (!reduceMotion || inline) replayStart = now;
			}
			const k = (now - replayStart) / REPLAY_MS;
			if (frame && iterations && k >= 0 && k < 1) {
				const f = k * (frame.length - 1);
				const a = Math.floor(f);
				const b = Math.min(frame.length - 1, a + 1);
				const u = f - a;
				const A = frame[a];
				const B = frame[b];
				for (let i = 0; i < n * 3; i++)
					positions[i] = (A[i] + (B[i] - A[i]) * u) / 32767;
				const it = Math.round(
					iterations[a] + (iterations[b] - iterations[a]) * u,
				);
				if (statusRef.current)
					statusRef.current.textContent = `t-SNE · iteration ${it}`;
			} else if (positions[0] !== finalPos[0] || k >= 1) {
				positions.set(finalPos);
				if (statusRef.current) statusRef.current.textContent = "";
			}
			pointGeo.attributes.position.needsUpdate = true;

			// fade towards the lit set
			const ease = reduceMotion ? 1 : 1 - Math.exp(-dt * 8);
			let cx = 0;
			let cy = 0;
			let cz = 0;
			let wsum = 0;
			for (let i = 0; i < n; i++) {
				const w = hl
					? hl[i]
					: topic == null || chunks[i].topic === topic
						? 1
						: 0;
				const goal = DIM_ALPHA + (1 - DIM_ALPHA) * w;
				alphas[i] += (goal - alphas[i]) * ease;
				if (w > 0.5) {
					cx += finalPos[i * 3] * w;
					cy += finalPos[i * 3 + 1] * w;
					cz += finalPos[i * 3 + 2] * w;
					wsum += w;
				}
			}
			pointGeo.attributes.aAlpha.needsUpdate = true;

			// re-aim the camera when the lit set changes
			const key = hl ? `h${wsum.toFixed(2)}${cx.toFixed(3)}` : `t${topic}`;
			if (key !== litKey) {
				litKey = key;
				const lit = hl || topic != null;
				if (lit && wsum > 0) {
					target.set(cx / wsum, cy / wsum, cz / wsum);
					let spread = 0;
					for (let i = 0; i < n; i++) {
						const w = hl ? hl[i] : chunks[i].topic === topic ? 1 : 0;
						if (w > 0.5)
							spread +=
								w *
								((finalPos[i * 3] - target.x) ** 2 +
									(finalPos[i * 3 + 1] - target.y) ** 2 +
									(finalPos[i * 3 + 2] - target.z) ** 2);
					}
					const radius = Math.sqrt(spread / wsum);
					targetDistance = THREE.MathUtils.clamp(
						radius * 4.2 + 0.6,
						1.3,
						HOME_DISTANCE,
					);
				} else {
					target.set(0, 0, 0);
					targetDistance = HOME_DISTANCE;
				}
			}
			const fly = reduceMotion ? 1 : 1 - Math.exp(-dt * 2.5);
			controls.target.lerp(target, fly);
			const offset = camera.position.clone().sub(controls.target);
			offset.setLength(
				offset.length() + (targetDistance - offset.length()) * fly,
			);
			camera.position.copy(controls.target).add(offset);
			controls.update(dt);

			// lines follow the points and the lit set
			edges.forEach(([a, b], e) => {
				linePos.set(positions.subarray(a * 3, a * 3 + 3), e * 6);
				linePos.set(positions.subarray(b * 3, b * 3 + 3), e * 6 + 3);
				const alpha =
					Math.min(alphas[a], alphas[b]) *
					(crossDoc[e] ? 0.55 : 0.28) *
					(light ? 0.7 : 1);
				color.set(TOPIC_COLORS[chunks[a].topic % TOPIC_COLORS.length]);
				// on paper, lines are a darker shade so they read as pencil, not neon
				if (light) color.multiplyScalar(0.65);
				lineCol.set(
					[color.r, color.g, color.b, alpha, color.r, color.g, color.b, alpha],
					e * 8,
				);
			});
			lineGeo.attributes.position.needsUpdate = true;
			lineGeo.attributes.color.needsUpdate = true;

			if (inline) {
				pointMat.uniforms.uScale.value = fitInlineCamera(
					camera,
					positions,
					alphas,
					height,
				);
			}

			renderer.render(scene, camera);

			// screen positions for picking and the hover card
			for (let i = 0; i < n; i++) {
				v.fromArray(positions, i * 3).project(camera);
				projected[i * 2] = ((v.x + 1) / 2) * width;
				projected[i * 2 + 1] = ((1 - v.y) / 2) * height;
			}
			if (pointer) setHovered(pick(pointer));
			if (inline) {
				const i = live.current.preview;
				if (i !== null && markerRef.current) {
					markerRef.current.style.transform = `translate(${projected[i * 2]}px, ${projected[i * 2 + 1]}px)`;
				}
				return;
			}
			if (hovered >= 0) {
				const x = projected[hovered * 2];
				const y = projected[hovered * 2 + 1];
				setHover((h) =>
					h &&
					h.chunk === hovered &&
					h.touch === touch &&
					Math.abs(h.x - x) < 0.5 &&
					Math.abs(h.y - y) < 0.5
						? h
						: { chunk: hovered, x, y, touch },
				);
			}
		};
		raf = requestAnimationFrame(tick);

		return () => {
			cancelAnimationFrame(raf);
			window.clearTimeout(resumeTimer);
			themeObserver.disconnect();
			ro.disconnect();
			io.disconnect();
			el.removeEventListener("pointermove", onMove);
			el.removeEventListener("pointerleave", onLeave);
			el.removeEventListener("pointerdown", onDown);
			el.removeEventListener("pointerup", onUp);
			el.removeEventListener("pointercancel", clearPointer);
			controls.dispose();
			pointGeo.dispose();
			pointMat.dispose();
			lineGeo.dispose();
			lineMat.dispose();
			renderer.dispose();
			el.remove();
		};
	}, [layout, trajectory, zoom, onUnsupported, selection]);

	const chunk = hover ? layout.chunks[hover.chunk] : null;
	const doc = chunk ? layout.docs[chunk.doc] : null;

	return (
		<div
			ref={mountRef}
			role="img"
			aria-label={`Map of ${layout.chunks.length} sections of ${layout.docs.length} posts, projects and talks, placed so that similar sections sit close together.`}
			className={cn("relative overflow-hidden", className)}
		>
			<span
				ref={statusRef}
				aria-hidden="true"
				className="pointer-events-none absolute bottom-2 right-3 font-mono text-xs text-muted-foreground"
			/>
			{preview !== null && (
				<span
					ref={markerRef}
					aria-hidden="true"
					className="pointer-events-none absolute top-0 left-0 -m-2.5 size-5 rounded-full border-2 border-foreground ring-1 ring-background"
				/>
			)}
			{selection !== "inline" && hover && chunk && doc && (
				<div
					role="tooltip"
					className="pointer-events-none absolute z-10 w-64 rounded-md border bg-popover p-2.5 text-xs text-popover-foreground"
					style={{
						left: Math.min(
							Math.max(hover.x + 14, 8),
							(mountRef.current?.clientWidth ?? 300) - 264,
						),
						top: Math.max(8, hover.y - 84),
					}}
				>
					<div className="text-muted-foreground">
						{doc.kind} · {layout.topics[chunk.topic]?.label}
					</div>
					<div className="mt-0.5 font-medium text-foreground">
						<MarkdownText content={doc.title} />
					</div>
					{chunk.heading && (
						<div className="text-foreground/60">
							§ <MarkdownText content={chunk.heading} />
						</div>
					)}
					<div className="mt-1 text-muted-foreground">
						{selection === "read"
							? "click to read this section"
							: hover.touch
								? "tap again to open"
								: "click to open"}
					</div>
				</div>
			)}
		</div>
	);
}
