import type { ContentMetadata } from "@/lib/content";

interface ReadNextStep {
	/** The slug of the post to read next. */
	slug: string;
	/** What it adds to the post just read, not a summary of it. */
	reason: string;
}

/**
 * The one post to suggest at the end of another, chosen by hand and keyed by
 * the slug of the post it follows. Leave a post out when nothing clearly comes
 * next, or when its last section already links there.
 */
export const readNextSteps: Record<string, ReadNextStep> = {
	"decision-trees": {
		slug: "random-forests",
		reason:
			"A single tree can easily overfit. Let’s grow a whole forest on different samples and features, then have the trees vote.",
	},
	"random-forests": {
		slug: "gradient-boosting",
		reason:
			"We tried to make the trees in a random forest independent. With boosting, each new tree learns from what the ones before it got wrong.",
	},
	"gradient-boosting": {
		slug: "xgboost",
		reason:
			"XGBoost takes boosting a step further. We use a quadratic approximation of the loss to find the best weight for each leaf, with a penalty that helps avoid overfitting.",
	},
	"linear-regression": {
		slug: "feature-selection-l1-aic",
		reason:
			"We saw that lasso can zero out coefficients. Let’s use it to choose features for predicting gas mileage, then compare it with removing them one at a time.",
	},
	"feature-selection-l1-aic": {
		slug: "aic-bic",
		reason:
			"We let AIC and BIC decide which features to drop. Now we look at what each one measures, and why BIC tends to pick simpler models.",
	},
	"gradient-descent": {
		slug: "unconstrained-opt",
		reason:
			"Gradient descent takes us downhill, but is the point we reach a minimizer? The first and second derivatives help us find out.",
	},
	"unconstrained-opt": {
		slug: "convex-linear-opt-cvxpy",
		reason:
			"A local minimizer isn’t always a global one. For a convex problem it is, even with constraints, and we can solve one in Python with CVXPY.",
	},
	"mdp-bo": {
		slug: "ppo",
		reason:
			"We left off looking for the best policy. PPO is one of the algorithms that searches for it, and we take its loss function apart piece by piece.",
	},
};

/** Nothing when a post has no next step, or its step isn't another post. */
export function findReadNext(
	slug: string,
	posts: ContentMetadata[],
	steps = readNextSteps,
) {
	const step = Object.hasOwn(steps, slug) ? steps[slug] : undefined;
	if (!step || step.slug === slug) return undefined;
	const post = posts.find((candidate) => candidate.slug === step.slug);
	return post && { post, reason: step.reason };
}
