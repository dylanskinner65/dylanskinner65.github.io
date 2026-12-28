// Every interactive figure registered in src/registry/prose.tsx needs browser
// checks. This compares what is registered, what the articles use and what
// tests/browser/posts.json says is checked. tests/browser/README.md has the
// steps for a new figure.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";

const root = join(import.meta.dirname, "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const HOW = "See tests/browser/README.md, under Adding a figure.";

// Components in prose.tsx that aren't figures. A new one that is neither here
// nor made by figureBlock() fails below, so a figure can't skip its checks.
const plain = ["code-tabs", "compare", "disclosure", "math-display"];

/** The directives in prose.tsx, each figure with its views, and the rest. */
function registered(source) {
	const file = ts.createSourceFile(
		"prose.tsx",
		source,
		ts.ScriptTarget.Latest,
		true,
		ts.ScriptKind.TSX,
	);
	const blocks = {};
	const directives = {};
	const others = [];
	let components;
	const name = (node) => node.name?.text ?? node.name?.getText(file);
	(function visit(node) {
		if (ts.isVariableDeclaration(node) && node.initializer) {
			const value = node.initializer;
			if (
				ts.isCallExpression(value) &&
				value.expression.getText(file) === "figureBlock"
			) {
				const views = {};
				for (const view of value.arguments[1].properties) {
					const id = view.initializer.properties.find((p) => name(p) === "id");
					views[name(view)] = id ? id.initializer.text : null;
				}
				blocks[name(node)] = views;
			}
			if (name(node) === "markdownComponents") components = value;
		}
		ts.forEachChild(node, visit);
	})(file);
	assert.ok(components, "prose.tsx has no markdownComponents");
	for (const entry of components.properties) {
		// `{ kde }` is short for `{ kde: kde }`.
		const value = (entry.initializer ?? entry.name)?.getText(file);
		if (blocks[value]) directives[name(entry)] = blocks[value];
		else others.push(name(entry));
	}
	return { blocks, directives, others };
}

/** The figure directives in one article, as [directive, view]. */
function used(markdown, directives) {
	return [...markdown.matchAll(/^\s*:{2,}([a-z][\w-]*)\{([^}]*)\}/gim)]
		.filter(([, name]) => Object.hasOwn(directives, name))
		.map(([, name, attributes]) => [
			name,
			/\bview\s*=\s*["']?([\w-]+)/.exec(attributes)?.[1],
		]);
}

/** The checks in some Python, as { name: [the pages it opens] }. */
function opens(python) {
	const checks = {};
	for (const code of python.split(/^(?=def |class )/m)) {
		const [, name] =
			/^def (\w+)\(browser, name, base, mode, shots\):/.exec(code) ?? [];
		if (name)
			checks[name] = [
				...code.matchAll(/mode, shots, "([\w-]+)"\)|\{base\}\/([\w/-]+)"/g),
			].map(([, slug, path]) => path ?? `blog/${slug}`);
	}
	return checks;
}

/** What is wrong between the figures, the articles and the checks. */
function gaps({ directives, articles, posts, checks }) {
	const wrong = [];
	const shown = new Set();
	for (const [path, markdown] of Object.entries(articles)) {
		const figures = used(markdown, directives);
		if (!figures.length) {
			if (posts[path])
				wrong.push(`posts.json lists ${path}, which has no figures`);
			continue;
		}
		for (const [name, view] of figures) {
			if (Object.hasOwn(directives[name], view)) shown.add(`${name} ${view}`);
			else
				wrong.push(`${path} asks for ${name} ${view}, which isn't registered`);
		}
		const post = posts[path];
		if (!post) {
			wrong.push(`${path} has interactive figures but no browser checks`);
			continue;
		}
		const numbered = figures.filter(
			([name, view]) => directives[name][view],
		).length;
		if (post.figures !== numbered)
			wrong.push(
				`${path} has ${numbered} numbered figures, but posts.json says ${post.figures}`,
			);
		if (!Object.hasOwn(checks, post.check))
			wrong.push(`${path} is checked by ${post.check}(), which doesn't exist`);
		else if (checks[post.check].join() !== path)
			wrong.push(
				`${path} is checked by ${post.check}(), which opens ${checks[post.check]}`,
			);
	}
	for (const path of Object.keys(posts))
		if (!(path in articles))
			wrong.push(`posts.json lists ${path}, which doesn't exist`);
	for (const [name, views] of Object.entries(directives))
		for (const view of Object.keys(views))
			if (!shown.has(`${name} ${view}`))
				wrong.push(
					`${name} ${view} is registered, but no article shows it to a browser`,
				);
	const names = Object.values(posts).map((post) => post.check);
	for (const check of new Set(names))
		if (names.indexOf(check) !== names.lastIndexOf(check))
			wrong.push(`${check}() is listed for two articles`);
	return wrong;
}

const prose = registered(read("src/registry/prose.tsx"));
const articles = Object.fromEntries(
	["blog", "projects", "talks"].flatMap((kind) =>
		readdirSync(join(root, "src/content", kind))
			.filter((file) => file.endsWith(".md"))
			.map((file) => {
				const markdown = read(`src/content/${kind}/${file}`);
				const slug = /^slug:\s*["']?([^"'\s]+)/m.exec(markdown)?.[1];
				return [`${kind}/${slug ?? file.slice(0, -3)}`, markdown];
			}),
	),
);
const posts = JSON.parse(read("tests/browser/posts.json"));
// Each check in the Python files, and the articles it opens. The browser run
// compares the page it lands on too, but this fails sooner.
const checks = opens(
	["articles.py", "figures.py"]
		.map((file) => read(`tests/browser/${file}`))
		.join("\n"),
);

test("every interactive figure has browser checks", () => {
	assert.deepEqual(gaps({ ...prose, articles, posts, checks }), [], HOW);
});

test("every directive in prose.tsx is a figure or known not to be one", () => {
	const html =
		/^(h[2-5]|figure|figcaption|blockquote|[ou]l|li|img|t(able|head|body|r|h|d)|pre|code|a)$/;
	const unknown = prose.others.filter(
		(name) => !html.test(name) && !plain.includes(name),
	);
	assert.deepEqual(unknown, [], `Register figures with figureBlock(). ${HOW}`);
	assert.equal(
		Object.keys(prose.directives).length,
		Object.keys(prose.blocks).length,
		"a figureBlock() has no directive",
	);
	assert.ok(Object.keys(prose.directives).length >= 8);
});

test("a figure without checks is reported", () => {
	const { directives, others } = registered(`
		const Old = figureBlock<V>(X, { index: { height: "h-1" }, one: { id: "figure-1", height: "h-1" } });
		const New = figureBlock<V>(Y, { "two-b": { id: "figure-2", height: "h-1" }, inline: { inline: true, height: "h-1" } });
		const markdownComponents: Components & { old: 1 } = { old: Old, "new-one": New, loose: Loose, h2: () => <h2 /> };
	`);
	assert.deepEqual(directives, {
		old: { index: null, one: "figure-1" },
		"new-one": { "two-b": "figure-2", inline: null },
	});
	assert.deepEqual(others, ["loose", "h2"]);

	const show = (...figures) =>
		figures
			.map(([name, view]) => `:::${name}{view="${view}"}\n:::\n`)
			.join("\nWords.\n");
	const good = {
		directives,
		articles: {
			"blog/a": show(["old", "index"], ["old", "one"]),
			"blog/b": show(["new-one", "two-b"], ["new-one", "inline"]),
			"blog/words": "No figures, only ::: and :::theorem{title='x'}\n",
		},
		posts: {
			"blog/a": { check: "a", figures: 1 },
			"blog/b": { check: "b", figures: 1 },
		},
		checks: { a: ["blog/a"], b: ["blog/b"], showcase: ["dev/visualization"] },
	};
	assert.deepEqual(gaps(good), []);

	const without = (change) => gaps({ ...good, ...change }).join("\n");
	assert.match(
		without({ posts: { "blog/a": good.posts["blog/a"] } }),
		/blog\/b has interactive figures but no browser checks/,
	);
	assert.match(
		without({ checks: { a: ["blog/a"] } }),
		/checked by b\(\), which doesn't exist/,
	);
	assert.match(
		without({
			articles: {
				...good.articles,
				"blog/a": good.articles["blog/a"] + show(["new-one", "two-b"]),
			},
		}),
		/blog\/a has 2 numbered figures, but posts.json says 1/,
	);
	assert.match(
		without({ articles: { ...good.articles, "blog/a": show(["old", "one"]) } }),
		/old index is registered, but no article shows it/,
	);
	assert.match(
		without({
			articles: {
				...good.articles,
				"blog/a": good.articles["blog/a"] + show(["old", "typo"]),
			},
		}),
		/asks for old typo, which isn't registered/,
	);
	assert.match(
		without({
			posts: { ...good.posts, "blog/gone": { check: "a", figures: 1 } },
		}),
		/blog\/gone, which doesn't exist/,
	);
	assert.match(
		without({
			posts: { ...good.posts, "blog/words": { check: "a", figures: 1 } },
		}),
		/blog\/words, which has no figures/,
	);
});

test("a check that opens another page is reported", () => {
	const copied = opens(`
def kde(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "kernel-density-estimation")

class Post:
    def __init__(self, browser, name, base, mode, shots, slug):
        self.page = open_page(browser, f"{base}/blog/{slug}", mode)

def copy(browser, name, base, mode, shots):
    post = Post(browser, name, base, mode, shots, "kernel-density-estimation")

def showcase(browser, name, base, mode, shots):
    page = open_page(browser, f"{base}/dev/visualization", mode, check)
`);
	assert.deepEqual(copied, {
		kde: ["blog/kernel-density-estimation"],
		copy: ["blog/kernel-density-estimation"],
		showcase: ["dev/visualization"],
	});
	const check = (name) =>
		gaps({
			directives: { fig: { one: "figure-1" } },
			articles: { "blog/new": ':::fig{view="one"}\n:::\n' },
			posts: { "blog/new": { check: name, figures: 1 } },
			checks: copied,
		});
	assert.deepEqual(check("copy"), [
		"blog/new is checked by copy(), which opens blog/kernel-density-estimation",
	]);
	assert.deepEqual(check("showcase"), [
		"blog/new is checked by showcase(), which opens dev/visualization",
	]);
});

test("both suites pin the same browser tools", () => {
	const [figures, dashboard] = ["figures.py", "dashboard_charts.py"].map(
		(file) => /^# dependencies = (.*)$/m.exec(read(`tests/browser/${file}`))[1],
	);
	assert.equal(figures, dashboard);
	for (const dependency of JSON.parse(figures))
		assert.match(dependency, /^[a-z]+==[\d.]+$/, "pin the exact version");
});
