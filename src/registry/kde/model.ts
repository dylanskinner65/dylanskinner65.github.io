export const kernels = [
	"Gaussian",
	"Uniform",
	"Triangular",
	"Epanechnikov",
] as const;
export type Kernel = (typeof kernels)[number];
export type Point = { x: number; y: number };
export type Domain = readonly [number, number];
export const sampleDomain: Domain = [-4, 13];
export const builderDomain: Domain = [-2, 12];
export const startingPoints = [1, 2.15, 3.15, 6.8, 7.75];

export function kernel(z: number, kind: Kernel) {
	if (kind === "Gaussian")
		return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
	if (Math.abs(z) > 1) return 0;
	if (kind === "Uniform") return 0.5;
	if (kind === "Triangular") return 1 - Math.abs(z);
	return 0.75 * (1 - z * z);
}

// A uniform kernel changes only at the edges of its window. Draw every jump,
// including a vertical edge at each change, even on a narrow phone.
function uniformCurve(data: number[], h: number, [min, max]: Domain) {
	const edges = data
		.flatMap((x) => [
			{ x: x - h, change: 1 },
			{ x: x + h, change: -1 },
		])
		.sort((a, b) => a.x - b.x);
	const mass = 1 / (2 * h * data.length);
	let count = 0;
	const points: Point[] = [];
	for (const { x, change } of edges) {
		if (x > max) break;
		if (x >= min) {
			if (!points.length) points.push({ x: min, y: count * mass });
			points.push({ x, y: count * mass }, { x, y: (count + change) * mass });
		}
		count += change;
	}
	if (!points.length) points.push({ x: min, y: count * mass });
	points.push({ x: max, y: count * mass });
	return points;
}

// Evaluate on the same grid for every viewport. Only visits grid positions
// inside each kernel's support (eight standard deviations for the Gaussian).
export function estimate(
	data: number[],
	h: number,
	kind: Kernel,
	domain: Domain,
	steps = 1200,
): Point[] {
	if (kind === "Uniform") return uniformCurve(data, h, domain);
	const [min, max] = domain;
	const dx = (max - min) / steps;
	const curve = Array.from({ length: steps + 1 }, (_, i) => ({
		x: min + i * dx,
		y: 0,
	}));
	const radius = kind === "Gaussian" ? 8 * h : h;
	const weight = 1 / (h * data.length);
	for (const center of data) {
		const a = Math.max(0, Math.ceil((center - radius - min) / dx));
		const b = Math.min(steps, Math.floor((center + radius - min) / dx));
		for (let i = a; i <= b; i++)
			curve[i].y += kernel((curve[i].x - center) / h, kind) * weight;
	}
	return curve;
}

export function histogram(data: number[], n: number) {
	const min = Math.min(...data);
	const max = Math.max(...data);
	const width = (max - min) / n;
	const counts = Array<number>(n).fill(0);
	// Right-closed bins as defined in the post, including the minimum.
	for (const x of data) {
		const i = Math.ceil((x - min) / width) - 1;
		counts[Math.max(0, Math.min(i, n - 1))]++;
	}
	return counts.map((count, i) => ({
		left: min + i * width,
		right: min + (i + 1) * width,
		count,
		density: count / (width * data.length),
	}));
}
export type Bin = ReturnType<typeof histogram>[number];

export function freedmanDiaconis(sorted: number[]) {
	const quantile = (q: number) => {
		const index = (sorted.length - 1) * q;
		const i = Math.floor(index);
		return sorted[i] + (index - i) * (sorted[Math.ceil(index)] - sorted[i]);
	};
	const width =
		(2 * (quantile(0.75) - quantile(0.25))) / Math.cbrt(sorted.length);
	return {
		width,
		bins: Math.ceil((sorted[sorted.length - 1] - sorted[0]) / width),
	};
}

// Insert into the widest gap. Keep insertion order for undo and keyboard focus.
export function nextPoint(points: number[]) {
	const sorted = [-1, ...points.slice().sort((a, b) => a - b), 11];
	let gap = 0,
		position = 0;
	for (let i = 1; i < sorted.length; i++) {
		if (sorted[i] - sorted[i - 1] > gap) {
			gap = sorted[i] - sorted[i - 1];
			position = sorted[i - 1] + gap / 2;
		}
	}
	return observation(position);
}

export function observation(value: number) {
	return Math.max(0, Math.min(10, Math.round(value * 100) / 100));
}
export function fixed(v: number) {
	return v.toFixed(2).replace("-", "−");
}
