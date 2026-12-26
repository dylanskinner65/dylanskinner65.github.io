export type View = "surface" | "momentum" | "compare";
export type Point = { x: number; y: number; value: number };
export const STEPS = 180;
export const METHODS = ["Gradient descent", "Heavy ball", "Nesterov"] as const;

// The published equation has a +23 bump. The original notebook uses +13.
const bumps = [
	[8, 20, -7],
	[-19, 17, -4],
	[-7, -10, 23],
] as const;

export function evaluate(x: number, y: number) {
	let value = 0,
		dx = 0,
		dy = 0;
	for (const [a, b, weight] of bumps) {
		const u = x - a,
			v = y - b;
		const z = weight * Math.exp(-(u * u + v * v) / 100);
		value += z;
		dx -= (u * z) / 50;
		dy -= (v * z) / 50;
	}
	return { value, dx, dy };
}

// Velocity is the signed displacement. Plain descent is heavy ball with
// zero momentum. Nesterov alone samples the slope at the look-ahead point.
export function trajectory(
	start: number,
	alpha: number,
	beta: number,
	lookAhead = false,
) {
	let x = start,
		y = 5,
		vx = 0,
		vy = 0;
	const path: Point[] = [];
	for (let i = 0; i <= STEPS; i++) {
		const here = evaluate(x, y);
		path.push({ x, y, value: here.value });
		const { dx, dy } = lookAhead
			? evaluate(x + beta * vx, y + beta * vy)
			: here;
		vx = beta * vx - alpha * dx;
		vy = beta * vy - alpha * dy;
		x += vx;
		y += vy;
	}
	return path;
}

export function experiment(view: View, parameter: number) {
	const x = view === "compare" ? parameter : -6.2;
	const alpha = view === "surface" ? parameter : 0.7;
	const beta = view === "momentum" ? parameter : 0.7;
	const paths = [trajectory(x, alpha, 0)];
	if (view !== "surface") paths.push(trajectory(x, alpha, beta));
	if (view === "compare") paths.push(trajectory(x, alpha, beta, true));
	return paths;
}

export function format(value: number) {
	return (Math.abs(value) < 0.005 ? 0 : value).toFixed(2);
}

/** What the figure shows right now, with the maths between dollar signs. */
export function caption(
	view: View,
	parameter: number,
	paths: Point[][],
	step: number,
	hidden: number[],
) {
	const current = paths[0][step];
	if (hidden.length) {
		const shown = paths.flatMap((path, i) =>
			hidden.includes(i)
				? []
				: [`${METHODS[i]} at $${format(path[step].value)}$`],
		);
		return `Step $${step}$ shows ${shown.join(" and ")}. Select a hidden method to bring it back.`;
	}
	if (view === "surface") {
		if (step === 0)
			return "We start at $(-6.2,5)$. Switch between the surface and its contours to see the two valleys.";
		if (current.value < -3.99)
			return "The point is near the bottom of the shallow valley. The deeper minimum is still out of reach.";
		if (current.x < -10)
			return "The path turns toward the shallow valley. Dots mark every sixth step.";
		if (current.y > 13)
			return "The slope flattens near the ridge. Notice how tightly the dots bunch together.";
		return "The point moves downhill from $(-6.2,5)$. Dots mark every sixth step.";
	}
	if (view === "momentum" && parameter === 0)
		return "At zero momentum the two updates are identical. The paths coincide.";
	if (step <= 1)
		return "All methods start at rest and take the same first step.";
	if (step < 18 && view === "compare")
		return "Compare how far the three methods have moved from the same starting point.";
	if (view === "momentum") {
		const ball = paths[1][step];
		if (ball.x > 8.35 || ball.x < -19.35)
			return "Heavy ball has rolled past the minimum. The gradient now pulls it back toward the bottom.";
		if (ball.x > -5)
			return "Momentum carries the ball to the right. Plain gradient descent takes the left fork.";
		if (ball.x < -9)
			return "Both methods turn toward the shallower valley. Try increasing momentum to $0.70$.";
		return "Watch the ridge where the contours pinch together. Change momentum to see which way the ball turns.";
	}
	if (step <= 48)
		return `At step $${step}$, heavy ball is at $${format(paths[1][step].value)}$ and Nesterov is at $${format(paths[2][step].value)}$. The lower plot shows the gap.`;
	if (parameter === -6.2)
		return "The paths split near the ridge. Plain descent turns left, while both momentum methods reach the deeper valley on the right.";
	return parameter < -6.2
		? "All three methods head toward the shallower valley. The two momentum methods get there faster."
		: "All three methods head toward the deeper valley. Plain descent spends longer near the ridge.";
}
