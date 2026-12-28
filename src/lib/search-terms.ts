// The one list of abbreviations and topic terms that search understands.
// Keyword search and the in-browser model both read it, so "RL" and
// "reinforcement learning" find the same pages in the palette, on /search and
// on the writing map. Matching is by whole words: "RL" never touches "world".

interface Concept {
	/** Interchangeable names, the full one first. A query with one also finds
	 * pages with another, and pages matching the full name lead. */
	names: string[];
	/** Narrower terms that stand for the full name, but not the reverse. */
	leadsHere?: string[];
	/** What the search model reads for any of these, if not the full name. */
	meaning?: string;
}

const CONCEPTS: Concept[] = [
	{
		names: ["reinforcement learning", "rl"],
		leadsHere: ["drl", "deep rl", "deep reinforcement learning"],
	},
	{
		names: ["proximal policy optimization", "ppo"],
		leadsHere: [
			"clipped objective",
			"clipped surrogate objective",
			"clipped surrogate",
			"ppo clip",
		],
		// The model knows PPO. Spelled out, "optimization" pulls it towards
		// gradient descent and convex solvers.
		meaning: "PPO",
	},
	{
		names: [
			"markov decision process",
			"markov decision processes",
			"mdp",
			"mdps",
		],
	},
	{
		names: [
			"kernel density estimation",
			"kernel density estimator",
			"kernel density estimators",
			"kde",
			"kdes",
		],
	},
	{ names: ["machine learning", "ml"] },
	{
		// The post typesets it as $L^1$, which reads as "l 1".
		names: ["l 1 regularization", "l1 regularization"],
		leadsHere: ["l1", "l 1"],
		meaning: "L1 regularization",
	},
];

/** Lowercase words separated by single spaces, with punctuation dropped. */
export function words(text: string): string {
	return (
		text
			.toLowerCase()
			.match(/[\p{L}\p{N}]+/gu)
			?.join(" ") ?? ""
	);
}

const conceptOf = new Map(
	CONCEPTS.flatMap((concept) =>
		[...concept.names, ...(concept.leadsHere ?? [])].map(
			(term) => [term, concept] as const,
		),
	),
);
// Longest first, so "l1 regularization" isn't read as "l1" plus a word. The
// leading space is matched, not looked behind for: Safari 16.3 and older can't
// parse a lookbehind, and this file loads with every page.
const TERM = new RegExp(
	` (?:${[...conceptOf.keys()]
		.sort((a, b) => b.length - a.length)
		.join("|")})(?= )`,
	"g",
);

/** Rewrite each concept in the query once; repeats of it add nothing. */
function rewrite(
	query: string,
	replace: (concept: Concept, term: string) => string,
) {
	const seen = new Set<Concept>();
	return words(
		` ${words(query)} `.replace(TERM, (match) => {
			const term = match.trim();
			const concept = conceptOf.get(term);
			if (!concept || seen.has(concept)) return "";
			seen.add(concept);
			return ` ${replace(concept, term)}`;
		}),
	);
}

/** The query as the search model should read it. */
export function expandForMeaning(query: string): string {
	const expanded = rewrite(
		query,
		(concept) => concept.meaning ?? concept.names[0],
	);
	return expanded === words(query) ? query : expanded;
}

/**
 * Every wording of the query to match exactly, best first. Empty when it
 * names no concept.
 */
export function wordings(query: string): string[] {
	const present: { concept: Concept; names: string[] }[] = [];
	rewrite(query, (concept, term) => {
		const same = concept.names.includes(term);
		present.push({
			concept,
			names: same ? concept.names : concept.names.slice(0, 1),
		});
		return "";
	});
	// Vary one concept at a time, so a pasted list can't multiply.
	return [
		...new Set(
			present.flatMap((varied) =>
				varied.names.map((name) =>
					rewrite(query, (concept) =>
						concept === varied.concept ? name : concept.names[0],
					),
				),
			),
		),
	];
}

/** The words in a query that are abbreviations by themselves, such as "rl". */
export function abbreviations(query: string): string[] {
	return words(query)
		.split(" ")
		.filter((word) => conceptOf.has(word));
}

// Searches to offer when nothing matched. tests/search-corpus.test.mjs checks
// that each one finds pages.
export const SUGGESTIONS = [
	"reinforcement learning",
	"AI agents",
	"knot theory",
	"gradient boosting",
	"linear regression",
	"kernel density",
	"decision trees",
	"hockey",
];

/** Searches worth trying instead, those sharing a word with the query first. */
export function suggestSearches(query: string, limit = 4): string[] {
	const asked = new Set(words(query).split(" "));
	const shares = (suggestion: string) =>
		words(suggestion)
			.split(" ")
			.some((word) => asked.has(word));
	const others = SUGGESTIONS.filter((text) => words(text) !== words(query));
	return [
		...others.filter(shares),
		...others.filter((suggestion) => !shares(suggestion)),
	].slice(0, limit);
}
