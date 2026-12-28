// The Pull request pane's main part on a real page: `PullRequestAt` against a stand-in
// `PullRequest` that answers as the test says. It draws the pull request (state, branches, checks failing first with
// their total, reviews, unresolved threads), reads again on Refresh, and shows each empty state in its own words.

// roam-test: plugins ../primitives
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allow, constant } from "@earendil-works/pi-roam/v1";
import type { Location } from "@earendil-works/pi-roam/v1/harness";
import { DESKTOP, ids, PHONE, type Viewport } from "@earendil-works/pi-roam/v1/testing";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import primitivesWeb from "../../primitives/web.tsx";
import { type PrRead, PullRequest, type PullRequestInfo, type Watch, type WatchAnswer } from "../contract.ts";
import { detailsOf, pullRequestOf } from "../gh-parse.ts";
import { PullRequestAt } from "../pr-pane.tsx";
import { DETAILS, OPEN_VIEW } from "./fixtures.ts";
import { settable, standInFor } from "./stand-ins.ts";

const session = ids.session("s1");
const conversation = ids.conversation("1");
const location: Location = { machine: "m1" as Location["machine"], folder: ids.folder("/home/ann/shop") };

const OPEN_PARSED = pullRequestOf(OPEN_VIEW, detailsOf(DETAILS));
assert.ok(OPEN_PARSED !== undefined);
const OPEN: PullRequestInfo = OPEN_PARSED;
const OPEN_READ: PrRead = { kind: "pr", pr: OPEN };

/** A watch of #123 as the server lists it. */
function watchOf(over: Partial<Watch> = {}): Watch {
	return {
		watch: "w1" as Watch["watch"],
		conversation: "1",
		repository: "acme/shop",
		number: 123,
		title: "Add the pull request pane",
		url: "https://github.com/acme/shop/pull/123",
		startedAt: 1 as Watch["startedAt"],
		failures: 0,
		problem: "",
		detail: "",
		muted: false,
		...over,
	};
}

/** What the stand-in's watch calls were asked, and what `watch` answers (`null`: start a watch, as the server does). */
type Watching = {
	readonly asked: { method: string; args: unknown }[];
	refuse: WatchAnswer | null;
};

/**
 * The page with the pane at `location`, its `PullRequest` answering `answer()` at each read and listing `watches`
 * (live: Watch adds one, Stop watching removes it); how many reads it had, and its watch calls.
 */
async function open(answer: () => PrRead, viewport: Viewport = DESKTOP, watches: readonly Watch[] = []) {
	let reads = 0;
	const listed = settable<{ rows: Watch[]; moreAfter: boolean }>({ rows: [...watches], moreAfter: false });
	const watching: Watching = { asked: [], refuse: null };
	const page = await componentPage({ facets: [{ name: "jalco.primitives", facet: primitivesWeb }], viewport });
	await standInFor(page, [PullRequest], (host) =>
		host.serve(
			PullRequest,
			(_params, _principal, _admitted, self) => ({
				watches: listed.on(self),
				read: async ({ at, details }) => {
					assert.deepEqual(at, location);
					assert.equal(details, true);
					reads += 1;
					return answer();
				},
				watch: async (args) => {
					watching.asked.push({ method: "watch", args });
					if (watching.refuse !== null) return watching.refuse;
					const watch = watchOf();
					listed.set({ rows: [watch], moreAfter: false });
					return { kind: "watching", watch, already: false, pr: OPEN };
				},
				watching: async () => listed.value.rows,
				unwatch: async (args) => {
					watching.asked.push({ method: "unwatch", args });
					listed.set({ rows: [], moreAfter: false });
					return { stopped: 1 };
				},
			}),
			{ admit: () => constant(allow({})) },
		),
	);
	page.render(<PullRequestAt conversation={conversation} location={location} session={session} />);
	return { page, reads: () => reads, watching };
}

describe("the pull request pane", () => {
	it("draws the pull request: state, branches, checks with their total, reviews and threads", async () => {
		const { page: p } = await open(() => OPEN_READ);
		const link = await p.screen.findByRole("link", { name: "#123 Add the pull request pane" });
		assert.equal(link.getAttribute("href"), "https://github.com/acme/shop/pull/123");
		assert.equal(link.getAttribute("target"), "_blank");
		await p.screen.findByText("Open");
		await p.screen.findByText("feature/pane → main");
		await p.screen.findByText("Has conflicts");
		await p.screen.findByText("Changes requested");
		assert.deepEqual(
			[...document.querySelectorAll("[data-github-checks-total] > span")].map((each) => each.textContent),
			["1 failing", "2 running", "2 passing", "1 skipped"],
		);
		// Passed and skipped checks are folded away; failing and running ones are not.
		assert.equal(document.querySelectorAll("[data-github-check]").length, 3);
		await p.user.click(p.screen.getByRole("button", { name: "2 passing" }));
		await p.user.click(p.screen.getByRole("button", { name: "1 skipped" }));
		const checks = [...document.querySelectorAll("[data-github-check]")].map((each) =>
			each.getAttribute("data-github-check"),
		);
		assert.deepEqual(checks, ["fail", "running", "running", "pass", "pass", "skipped"], "failing first");
		// A check whose address is not http(s) is plain text, not a link.
		assert.equal(p.screen.queryByRole("link", { name: "deploy-preview" }), null);
		await p.screen.findByText("deploy-preview");
		await p.screen.findByRole("link", { name: "cyd requested changes" });
		await p.screen.findByRole("link", { name: "src/pane.tsx:40" });
		await p.screen.findByText("Why not reuse the hook?");
		await p.screen.findByText("ghost");
		await p.screen.findByText("outdated");
	});

	it("draws the same on a phone", async () => {
		const { page: p } = await open(() => OPEN_READ, PHONE);
		await p.screen.findByRole("link", { name: "#123 Add the pull request pane" });
		await p.screen.findByText("1 failing");
		await p.screen.findByRole("button", { name: "Refresh" });
	});

	it("reads again on Refresh", async () => {
		const { page: p, reads } = await open(() => OPEN_READ);
		await p.screen.findByText("1 failing");
		const before = reads();
		await p.user.click(p.screen.getByRole("button", { name: "Refresh" }));
		await waitFor(() => assert.equal(reads(), before + 1));
	});

	const EMPTY: readonly (readonly [PrRead, string])[] = [
		[{ kind: "ghMissing" }, "The gh command is not installed on this machine."],
		[{ kind: "notSignedIn" }, "Run gh auth login in a terminal on that machine."],
		[{ kind: "notRepository" }, "/home/ann/shop is not a git repository."],
		[{ kind: "noRemote" }, "This repository has no GitHub remote."],
		[{ kind: "noPullRequest", branch: "feature/pane" }, "Branch feature/pane has no pull request yet."],
		[{ kind: "noPullRequest", branch: "" }, "This folder is on no branch, so it has no pull request."],
	];
	for (const [read, words] of EMPTY) {
		it(`shows ${read.kind}${read.kind === "noPullRequest" && read.branch === "" ? " (detached)" : ""} in its own words`, async () => {
			await open(() => read);
			await waitFor(() => {
				const empty = document.querySelector(`[data-github-empty="${read.kind}"]`);
				assert.ok(empty?.textContent?.includes(words), `${read.kind}: ${empty?.textContent}`);
			});
			assert.equal(document.querySelector("[data-github-pr]"), null);
			assert.equal(document.querySelector("[data-github-watch]"), null, "nothing to watch");
		});
	}
});

describe("the pane's watch control", () => {
	it("starts a watch of the pull request shown, told to the pane's conversation, and stops it", async () => {
		const { page: p, watching } = await open(() => OPEN_READ);
		await p.user.click(await p.screen.findByRole("button", { name: "Watch" }));
		await p.screen.findByRole("button", { name: "Stop watching" });
		await p.screen.findByText(/^Watched: the agent gets a message/);
		assert.deepEqual(watching.asked[0], { method: "watch", args: { at: location, conversation, number: 123 } });
		await p.user.click(p.screen.getByRole("button", { name: "Stop watching" }));
		await p.screen.findByRole("button", { name: "Watch" });
		assert.deepEqual(watching.asked[1], { method: "unwatch", args: { watch: "w1" } });
	});

	it("shows a watch's slowed reads and its muted comments", async () => {
		const { page: p } = await open(() => OPEN_READ, DESKTOP, [
			watchOf({ failures: 3, problem: "notSignedIn", muted: true }),
		]);
		await p.screen.findByRole("button", { name: "Stop watching" });
		await p.screen.findByText(/failed 3 times in a row, so the watch now reads it every 5 minutes/);
		await p.screen.findByText(/no longer wakes the agent for reviews and comments/);
	});

	it("says why a watch did not start", async () => {
		const { page: p, watching } = await open(() => OPEN_READ);
		watching.refuse = { kind: "notSignedIn" };
		await p.user.click(await p.screen.findByRole("button", { name: "Watch" }));
		await waitFor(() =>
			assert.ok(
				document.querySelector('[data-github-watch-refused="notSignedIn"]')?.textContent?.includes("gh auth login"),
			),
		);
		assert.ok(p.screen.getByRole("button", { name: "Watch" }), "still unwatched");
	});

	it("offers no watch for a merged pull request", async () => {
		const { page: p } = await open(() => ({ kind: "pr", pr: { ...OPEN, state: "merged" } }));
		await p.screen.findByText("Merged");
		assert.equal(p.screen.queryByRole("button", { name: "Watch" }), null);
	});
});
