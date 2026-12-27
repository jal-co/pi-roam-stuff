// GitHub's answers read for the pull requests page, and what the page makes of them.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { paired, readPatch } from "../patch.ts";
import { filesOf, listedOf, pullOf } from "../pulls-parse.ts";
import { matches, pullsRoute } from "../pulls-route.ts";
import { blocked, ranked, reviewersOf, said, speakers, summed, timeline } from "../talk.ts";
import { FILES, LISTS, PATCH, PULL, SHA } from "./pulls-fixtures.ts";

const pull = pullOf("acme/shop", 34, PULL)!;

describe("the list", () => {
	it("holds each pull request once, in the first group it is in, the last touched first", () => {
		const { rows, more } = listedOf(LISTS);
		assert.deepEqual(
			rows.map((row) => [row.number, row.group, row.checks]),
			[
				[12, "asked", "passing"],
				[34, "mine", "failing"],
				[35, "mine", "passing"],
				[40, "others", "passing"],
			],
		);
		assert.equal(more, false);
		assert.equal(rows[2]!.state, "draft");
		assert.equal(rows[3]!.author.bot, true);
	});
	it("finds a row by any words it shows", () => {
		const row = listedOf(LISTS).rows[0]!;
		assert.ok(matches(row, "address ben #12"));
		assert.ok(matches(row, ""));
		assert.ok(!matches(row, "address ann"));
	});
	it("reads an odd answer as nothing", () => {
		assert.deepEqual(listedOf({ asked: null, mine: "x", others: { data: { search: { nodes: [null, {}] } } } }), {
			rows: [],
			more: false,
		});
		assert.equal(pullOf("acme/shop", 1, { data: { repository: { pullRequest: null } } }), undefined);
	});
});

describe("a pull request", () => {
	it("names its reviewers with their last verdict, apps too; a later comment takes none back", () => {
		assert.deepEqual(
			reviewersOf(pull).map((each) => [each.actor.login, each.actor.bot, each.verdict, each.stale]),
			[
				["reviewbot", true, "changesRequested", true],
				["ben", false, "approved", false],
				["dee", false, "waiting", false],
			],
		);
	});
	it("puts what was said in order, without a review that only carries threads", () => {
		assert.deepEqual(
			said(pull).map((each) => each.id),
			["C1", "C4", "T1", "T2", "C2", "C3"],
		);
		assert.deepEqual(
			speakers(said(pull)).map((each) => each.login),
			["deploys", "reviewbot", "ann", "ben"],
		);
		assert.deepEqual(
			timeline(pull)
				.slice(0, 3)
				.map((each) => each.kind),
			["opened", "happened", "commit"],
		);
	});
	it("puts the checks that need a look first, and says who ran them", () => {
		assert.deepEqual(
			ranked(pull.runs).map((run) => [run.name, run.state, run.app?.name]),
			[
				["test", "fail", "GitHub Actions"],
				["build", "running", "GitHub Actions"],
				["lint", "pass", "GitHub Actions"],
				["preview", "pass", "deploys"],
			],
		);
		assert.equal(summed(pull.runs)?.words, "1 of 4 failed");
		assert.equal(pull.runs[0]!.took, 120);
	});
	it("says why it can't merge", () => {
		assert.equal(blocked(pull), undefined);
		assert.equal(blocked({ ...pull, state: "draft" }), "Still a draft");
		assert.equal(blocked({ ...pull, mergeable: "conflicting" }), "Conflicts with main");
		assert.equal(blocked({ ...pull, can: { ...pull.can, write: false } }), "You have no write access");
		assert.equal(blocked({ ...pull, merge: { ...pull.merge, standing: "blocked" } }), "A required check failed");
		assert.deepEqual([pull.merge.methods, pull.merge.preferred, pull.sha], [["squash", "rebase"], "squash", SHA]);
	});
});

describe("a diff", () => {
	it("numbers each side's lines and pairs what was replaced", () => {
		const { rows, old, new: after } = readPatch(PATCH);
		const added = rows.filter((row) => row.kind === "line" && row.change === "add");
		assert.deepEqual(
			added.map((row) => row.kind === "line" && row.new),
			[2, 3, 22],
		);
		assert.equal(old.length, 6);
		assert.equal(after.length, 8);
		assert.deepEqual(paired(rows).slice(0, 5), [
			[0, 0],
			[1, 1],
			[2, 3],
			[undefined, 4],
			[5, 5],
		]);
		assert.deepEqual(readPatch("").rows, []);
	});
	it("reads a file without lines", () => {
		assert.deepEqual(filesOf(FILES)[1], {
			path: "public/logo.png",
			change: "added",
			additions: 0,
			deletions: 0,
			patch: "",
		});
	});
});

describe("the page's address", () => {
	it("carries the pull request and its tab, and refuses anything else", () => {
		const value = { ref: { repo: "acme/shop", number: 34 }, tab: "code" } as const;
		assert.deepEqual(pullsRoute.format(value), ["acme", "shop", "34", "code"]);
		assert.deepEqual(pullsRoute.parse(["acme", "shop", "34", "code"])?.value, value);
		assert.deepEqual(pullsRoute.parse([])?.value, undefined);
		assert.equal(pullsRoute.parse(["acme", "shop", "x"]), undefined);
	});
});
