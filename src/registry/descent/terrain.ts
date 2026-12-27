import { evaluate, type Point } from "@/registry/descent/model";

export type XY = { x: number; y: number };

// Draw the terrain once per resize, rotation or theme. A step of the descent
// moves only the SVG, which uses the very same projection.
export function surface(width: number, height: number, angle: number) {
	const sin = Math.sin(angle),
		cos = Math.cos(angle);
	function rotate({ x, y, value }: Point) {
		const depth = (x + 5.5) * sin + (y - 17) * cos;
		return {
			x: (y - 17) * sin - (x + 5.5) * cos,
			y: -depth * 0.49 - value * 1.69,
			depth,
			value,
		};
	}
	const cols = width < 500 ? 42 : 64,
		rows = Math.round(cols * 0.61);
	const mesh = Array.from({ length: rows + 1 }, (_, j) =>
		Array.from({ length: cols + 1 }, (_, i) => {
			const x = (i * 50) / cols - 30.5,
				y = (j * 29) / rows + 3;
			return rotate({ x, y, value: evaluate(x, y).value });
		}),
	);
	// One scale for the whole turn, so the surface keeps its size and its middle
	// stays put as it goes round. A point goes round at `far` from the middle.
	let reach = 0,
		top = 0,
		bottom = 0;
	for (const { x, depth, value } of mesh.flat()) {
		const far = Math.hypot(x, depth);
		reach = Math.max(reach, far);
		top = Math.min(top, -far * 0.49 - value * 1.69);
		bottom = Math.max(bottom, far * 0.49 - value * 1.69);
	}
	const pad = width < 500 ? 9 : 40;
	const sx = (width / 2 - pad) / reach;
	const sy = (height - 24) / (bottom - top);
	const scale = ({ x, y }: XY) => ({
		x: width / 2 + x * sx,
		y: 12 + (y - top) * sy,
	});

	function paint(c: CanvasRenderingContext2D, ink: string, dark: boolean) {
		const tiles = [];
		for (let j = 0; j < rows; j++)
			for (let i = 0; i < cols; i++) {
				const a = mesh[j][i],
					b = mesh[j + 1][i + 1];
				tiles.push({
					corners: [a, mesh[j + 1][i], b, mesh[j][i + 1]],
					depth: a.depth + b.depth,
					shade: Math.max(
						0,
						Math.min(
							1,
							(0.75 - (a.value + b.value) / 2) / 8 + 0.14 * (b.value - a.value),
						),
					),
				});
			}
		// Paint back to front, with opaque faces so the far edges stay hidden.
		const palette = Array.from({ length: 101 }, (_, i) => {
			c.fillStyle = `color-mix(in srgb, ${ink} ${(dark ? 12 : 8) + i * 0.7}%, ${dark ? "black" : "white"})`;
			return c.fillStyle;
		});
		c.lineJoin = "round";
		for (const { corners, shade } of tiles.sort((a, b) => b.depth - a.depth)) {
			c.beginPath();
			for (const vertex of corners) {
				const p = scale(vertex);
				c.lineTo(p.x, p.y);
			}
			c.closePath();
			c.fillStyle = palette[Math.round(shade * 100)];
			c.fill();
			c.strokeStyle = ink;
			c.lineWidth = width < 500 ? 0.6 : 0.8;
			c.globalAlpha = 0.5;
			c.stroke();
			c.globalAlpha = 1;
		}
	}
	return { project: (p: Point) => scale(rotate(p)), paint };
}

export function contours(width: number, height: number) {
	// The outer contour reaches y ≈ 36.6, nearly 20 units above the center.
	const k = Math.min((width - 8) / 61, (height - 24) / 40);
	const project = ({ x, y }: XY) => ({
		x: width / 2 + (x + 5.5) * k,
		y: height / 2 + (17 - y) * k,
	});
	function paint(c: CanvasRenderingContext2D, ink: string) {
		// Sample once, then interpolate level crossings along each cell edge.
		const cols = Math.ceil(width / 2),
			rows = Math.ceil(height / 2);
		const grid = Array.from({ length: rows + 1 }, (_, j) =>
			Array.from(
				{ length: cols + 1 },
				(_, i) =>
					evaluate((i * 2 - width / 2) / k - 5.5, (height / 2 - j * 2) / k + 17)
						.value,
			),
		);
		c.fillStyle = c.strokeStyle = ink;
		c.lineWidth = width < 500 ? 0.85 : 1.1;
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const a = grid[j][i];
				if (a < -0.45) {
					c.globalAlpha = Math.ceil((-a - 0.45) / 0.48) * 0.023;
					c.fillRect(i * 2, j * 2, 2, 2);
				}
			}
		}
		c.globalAlpha = 0.54;
		for (let level = -0.45; level > -7; level -= 0.48) {
			c.beginPath();
			for (let j = 0; j < rows; j++)
				for (let i = 0; i < cols; i++) {
					const a = grid[j][i],
						b = grid[j][i + 1],
						d = grid[j + 1][i],
						e = grid[j + 1][i + 1];
					if (Math.min(a, b, d, e) > level || Math.max(a, b, d, e) < level)
						continue;
					const x = i * 2,
						y = j * 2;
					let first = true;
					function crossing(px: number, py: number) {
						if (first) c.moveTo(px, py);
						else c.lineTo(px, py);
						first = !first;
					}
					if (a < level !== b < level)
						crossing(x + (2 * (level - a)) / (b - a), y);
					if (b < level !== e < level)
						crossing(x + 2, y + (2 * (level - b)) / (e - b));
					if (d < level !== e < level)
						crossing(x + (2 * (level - d)) / (e - d), y + 2);
					if (a < level !== d < level)
						crossing(x, y + (2 * (level - a)) / (d - a));
				}
			c.stroke();
		}
	}
	return { project, paint };
}
