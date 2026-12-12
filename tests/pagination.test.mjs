import assert from "node:assert/strict";
import test from "node:test";
import { runnerImport } from "vite";

const {
	module: { paginate, pageSearch },
} = await runnerImport("./src/lib/pagination.ts");
const entries = [
	{ slug: "first", date: "2024-01-01" },
	{ slug: "newest", date: "2026-02-01" },
	{ slug: "middle", date: "2025-04-01" },
];

test("a return link leads to the page containing its article in newest-first order", () => {
	const list = paginate(entries, 2);
	assert.equal(list.pages, 2);
	assert.deepEqual(
		list.items(1).map((item) => item.slug),
		["newest", "middle"],
	);
	assert.equal(list.pageOf("first"), 2);
	for (const entry of entries) {
		const search = pageSearch(list.pageOf(entry.slug));
		const page = list.pageNumber(new URLSearchParams(search).get("page"));
		assert.ok(list.items(page).includes(entry));
	}
});

test("invalid page values never hide the list", () => {
	const list = paginate(entries, 2);
	for (const input of [null, "", "-1", "0", "abc", "2abc", "2.4"]) {
		assert.equal(list.pageNumber(input), 1);
	}
	assert.equal(list.pageNumber("99"), 2);
	assert.equal(paginate(entries, 6).items(1).length, 3);
	assert.equal(paginate(entries, 6).pageNumber("99"), 1);
});

test("paging preserves unrelated parameters and keeps page one at the base URL", () => {
	assert.equal(pageSearch(2), "?page=2");
	assert.equal(pageSearch(1, "?page=2"), "");
	assert.equal(pageSearch(3, "?tag=math&page=2"), "?tag=math&page=3");
	assert.equal(pageSearch(1, "?tag=math&page=2"), "?tag=math");
});
