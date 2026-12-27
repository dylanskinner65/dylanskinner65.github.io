// Generated offline from the same observations at every fit (scripts/aic_bic.py).
import data from "@/registry/criteria/data.json";

export const { curves, response, sample, observations } = data;
export const predictor = (i: number) => (2 * i) / (response.length - 1) - 1;
export const evaluate = (coefficients: number[], x: number) =>
	coefficients.reduceRight((sum, c) => sum * x + c, 0);
export const bestAic = Math.min(...curves.map((c) => c.aic));

export const digits = (v: number) =>
	v.toLocaleString("en-US").replaceAll(",", "{,}");

// Twice the gain in log likelihood when adding cylinders in the Auto MPG
// walkthrough. Removing it raised AIC by 0.44186983, saving a penalty of 2.
export const carGain = 2.44186983;
export const sizes = Array.from(
	new Set([
		392,
		...Array.from({ length: 301 }, (_, i) => Math.round(10 ** (1 + i / 100))),
	]),
).sort((a, b) => a - b);

// The slider steps by hundredths. Keep the exact values at the two
// interesting stops rather than displaying a tie with a nonzero delta.
export function gainAt(value: number, n: number) {
	const stop = Math.max(0, Math.min(1000, Math.round(100 * value)));
	const bic = Math.log(n);
	if (stop === Math.round(100 * bic)) return bic;
	return stop === Math.round(100 * carGain) ? carGain : stop / 100;
}
export function changes(n: number, gain: number) {
	const bic = Math.log(n);
	return { bic, a: 2 - gain, b: bic - gain };
}

export const features = [
	"Income",
	"House age",
	"Rooms",
	"Bedrooms",
	"Population",
	"Occupancy",
	"Latitude",
	"Longitude",
];
export const fullMask = data.loss.length - 1;
export const models = data.loss.map((loss, mask) => {
	const count = features.filter((_, i) => mask & (1 << i)).length;
	const k = count + 1; // Include the intercept, as in statsmodels OLS.
	return {
		mask,
		count,
		AIC: loss + 2 * k,
		BIC: loss + Math.log(observations) * k,
	};
});

// Separate nearby points horizontally within each feature count. The
// vertical coordinate always encodes the exact score gap on a log scale.
function rankBy(criterion: "AIC" | "BIC") {
	const sorted = [...models].sort((a, b) => a[criterion] - b[criterion]);
	const best = sorted[0];
	const groups = Array.from(
		{ length: features.length + 1 },
		() => [] as { height: number; offset: number }[],
	);
	const points = sorted.map((model, i) => {
		const score = model[criterion],
			gap = score - best[criterion],
			height = Math.log10(1 + gap);
		const group = groups[model.count];
		const neighbors = group.filter((p) => Math.abs(p.height - height) < 0.16);
		let offset = 0,
			clearance = -1;
		for (let j = 0; j <= 20 && neighbors.length; j++) {
			const candidate = (j % 2 === 0 ? -1 : 1) * Math.ceil(j / 2) * 0.035;
			const distance = Math.min(
				...neighbors.map(
					(p) => ((p.offset - candidate) * 2) ** 2 + (p.height - height) ** 2,
				),
			);
			if (distance > clearance) {
				clearance = distance;
				offset = candidate;
			}
			if (distance > 0.14 ** 2) break;
		}
		group.push({ height, offset });
		return {
			mask: model.mask,
			x: model.count + offset,
			height,
			rank: i + 1,
			score,
			gap,
		};
	});
	return {
		criterion,
		best: points[0],
		points: [...points].sort((a, b) => a.mask - b.mask),
	};
}
export const rankings = [rankBy("AIC"), rankBy("BIC")];
