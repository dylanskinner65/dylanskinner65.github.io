export const original = [1, 1, 0, 1, 0];

// Probability of this ordered sequence, with 0^0 = 1 for an absent outcome.
export function L(theta: number, heads: number, tosses: number) {
	return theta ** heads * (1 - theta) ** (tosses - heads);
}

// Derivative for the original three heads and two tails.
export function slope(theta: number) {
	return theta ** 2 * (1 - theta) * (3 - 5 * theta);
}
