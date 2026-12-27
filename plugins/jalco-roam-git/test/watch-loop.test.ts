// The watch loop (`watch-loop.ts`) on a fake clock, a fake table and a fake gh: news is delivered once, also across a
// restart (a new loop over the same table); a watch whose reads fail slows to every 5 minutes and recovers; a merge
// tells once and stops the watch; a session whose work ended stops its watches; a failed delivery is tried again with
// the same request id; one session's news in a tick is one message; with no watch the loop returns. An event has its
// pull request read between ticks, and leaves the ticks as they were.

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { WatchRecord } from "../store.ts";
import { firstSeen } from "../watch-diff.ts";
import {
	FAILURES_SLOW,
	type LoopDeps,
	runWhileWatched,
	type Sent,
	SLOW_MS,
	TICK_MS,
	tick,
	type WatchRead,
} from "../watch-loop.ts";
import { ghComment } from "./fixtures.ts";
import { ghCheck, type Now, snapshot } from "./watch-fixtures.ts";

/** A fake world: the table, the clock, what gh answers per watch, and what was sent. */
type World = {
	table: Map<string, WatchRecord>;
	now: number;
	answers: Map<string, WatchRead | (() => WatchRead)>;
	reads: string[];
	sent: { session: string; conversation: string; text: string; requestId: string }[];
	sendAnswer: Sent;
	/** The events to come: when, and the address of whose pull request. */
	events: { at: number; url: string }[];
	followed: string[][];
};

let world: World;
beforeEach(() => {
	world = {
		table: new Map(),
		now: 1_000_000,
		answers: new Map(),
		reads: [],
		sent: [],
		sendAnswer: "sent",
		events: [],
		followed: [],
	};
});

/** A loop's dependencies over `world`: a new value per "process" (the table and the clock are the world's). */
function deps(): LoopDeps {
	return {
		now: () => world.now,
		follow: (watches) => {
			world.followed.push(watches.map((row) => row.watch));
		},
		wait: async (ms) => {
			const next = world.events[0];
			if (next === undefined || next.at > world.now + ms) {
				world.now += ms;
				return new Set();
			}
			world.events.shift();
			world.now = Math.max(world.now, next.at);
			return new Set([next.url]);
		},
		list: async () => [...world.table.values()].sort((a, b) => a.startedAt - b.startedAt),
		update: async ({ session, watch, ...state }) => {
			const row = world.table.get(`${session}/${watch}`);
			if (row !== undefined) world.table.set(`${session}/${watch}`, { ...row, ...state });
		},
		remove: async ({ session, watch }) => {
			world.table.delete(`${session}/${watch}`);
		},
		read: async (row) => {
			world.reads.push(row.watch);
			const answer = world.answers.get(row.watch);
			assert.ok(answer !== undefined, `an answer for ${row.watch}`);
			return typeof answer === "function" ? answer() : answer;
		},
		send: async (session, conversation, text, requestId) => {
			world.sent.push({ session, conversation, text, requestId });
			return world.sendAnswer;
		},
		report: () => {},
	};
}

/** A watch `watch` of session `session` that first saw `now`. */
function watching(watch: string, now: Now, session = "s1", startedAt = 1): WatchRecord {
	const row: WatchRecord = {
		session: session as SessionId,
		watch: watch as WatchRecord["watch"],
		conversation: "",
		machine: "m1",
		folder: "/home/ann/shop",
		repository: "acme/shop",
		number: 123,
		title: "Add the pull request pane",
		url: "https://github.com/acme/shop/pull/123",
		startedAt: startedAt as WatchRecord["startedAt"],
		seen: firstSeen(snapshot(now)),
		failures: 0,
		nextAt: world.now as WatchRecord["nextAt"],
		commentWakes: 0,
		muted: false,
		problem: "",
		detail: "",
	};
	world.table.set(`${session}/${watch}`, row);
	return row;
}

/** gh answers `now` for `watch`. */
function answer(watch: string, now: Now): void {
	world.answers.set(watch, { kind: "read", snapshot: snapshot(now) });
}

/** One tick of a loop made by `make` (a fresh one per call: what a restart is), the clock then a minute on. */
async function tickOnce(make: () => LoopDeps = deps): Promise<void> {
	const d = make();
	await tick(d, await d.list());
	world.now += TICK_MS;
}

const RUNNING: Now = { checks: [ghCheck("test", "running")] };
const FAILED: Now = { checks: [ghCheck("test", "fail")] };

describe("the watch loop", () => {
	it("delivers each news once, also after a restart over the same table", async () => {
		watching("w1", RUNNING);
		answer("w1", FAILED);
		await tickOnce();
		assert.equal(world.sent.length, 1);
		assert.match(world.sent[0]!.text, /1 failed: CI \/ test/);
		await tickOnce();
		// A restart: a new loop, the same table.
		await tickOnce(() => deps());
		assert.equal(world.sent.length, 1, "told once");
		answer("w1", { ...FAILED, comments: [ghComment("c1", "ann", "Look at test")] });
		await tickOnce(() => deps());
		assert.equal(world.sent.length, 2);
		assert.match(world.sent[1]!.text, /New comment by ann/);
		assert.notEqual(world.sent[1]!.requestId, world.sent[0]!.requestId);
	});

	it(`reads a watch every 5 minutes after ${FAILURES_SLOW} failed reads in a row, and recovers`, async () => {
		watching("w1", RUNNING);
		world.answers.set("w1", { kind: "failed", problem: "notSignedIn", detail: "" });
		for (let read = 1; read <= FAILURES_SLOW; read++) await tickOnce();
		assert.equal(world.reads.length, FAILURES_SLOW);
		const row = world.table.get("s1/w1")!;
		assert.equal(row.failures, FAILURES_SLOW);
		assert.equal(row.problem, "notSignedIn");
		// Slowed: the next minutes read nothing until 5 minutes passed.
		const minutes = SLOW_MS / TICK_MS;
		for (let minute = 1; minute < minutes; minute++) await tickOnce();
		assert.equal(world.reads.length, FAILURES_SLOW, "no reads while slowed");
		answer("w1", RUNNING);
		await tickOnce();
		assert.equal(world.reads.length, FAILURES_SLOW + 1);
		assert.deepEqual([world.table.get("s1/w1")!.failures, world.table.get("s1/w1")!.problem], [0, ""]);
		assert.equal(world.sent.length, 0, "failures are never told to the agent");
	});

	it("tells a merge once and stops the watch", async () => {
		watching("w1", RUNNING);
		answer("w1", { state: "MERGED", checks: [ghCheck("test", "pass")] });
		await tickOnce();
		assert.equal(world.sent.length, 1);
		assert.match(world.sent[0]!.text, /was merged\. Its watch has ended\./);
		assert.equal(world.table.size, 0);
	});

	it("stops a session's watches when its work ended and the send is refused", async () => {
		watching("w1", RUNNING);
		answer("w1", FAILED);
		world.sendAnswer = "ended";
		await tickOnce();
		assert.equal(world.table.size, 0);
	});

	it("stops a watch whose session or machine is gone", async () => {
		watching("w1", RUNNING);
		world.answers.set("w1", { kind: "gone" });
		await tickOnce();
		assert.equal(world.table.size, 0);
		assert.equal(world.sent.length, 0);
	});

	it("tries a failed delivery again next tick with the same request id", async () => {
		watching("w1", RUNNING);
		answer("w1", FAILED);
		world.sendAnswer = "failed";
		await tickOnce();
		world.sendAnswer = "sent";
		await tickOnce();
		await tickOnce();
		assert.equal(world.sent.length, 2);
		assert.equal(world.sent[0]!.requestId, world.sent[1]!.requestId);
	});

	it("tells one session's news of a tick in one message, and each session its own", async () => {
		watching("w1", RUNNING, "s1", 1);
		watching("w2", RUNNING, "s1", 2);
		watching("w3", RUNNING, "s2", 3);
		answer("w1", FAILED);
		answer("w2", { ...RUNNING, mergeState: "BEHIND" });
		answer("w3", FAILED);
		await tickOnce();
		assert.deepEqual(
			world.sent.map((each) => each.session),
			["s1", "s2"],
		);
		assert.match(world.sent[0]!.text, /1 failed[\s\S]*behind its base branch/);
		assert.equal(world.reads.join(","), "w1,w2,w3", "one at a time, oldest first");
	});

	it("ticks while any watch is there and returns when none is left", async () => {
		watching("w1", RUNNING);
		let reads = 0;
		world.answers.set("w1", () => {
			reads += 1;
			return reads < 3
				? { kind: "read", snapshot: snapshot(RUNNING) }
				: { kind: "read", snapshot: snapshot({ state: "CLOSED" }) };
		});
		const start = world.now;
		await runWhileWatched(deps());
		assert.equal(reads, 3);
		assert.equal(world.table.size, 0);
		assert.equal(world.now - start, 3 * TICK_MS, "a tick a minute");
		assert.deepEqual(world.followed.at(-1), [], "no longer listened to");
		// No watch: it returns at once, reading nothing.
		await runWhileWatched(deps());
		assert.equal(reads, 3);
	});

	it("reads a pull request at its event, and keeps every watch's ticks where they were", async () => {
		watching("w1", RUNNING);
		const other = watching("w2", RUNNING, "s2", 2);
		world.table.set("s2/w2", { ...other, url: "https://github.com/acme/shop/pull/124" });
		const start = world.now;
		const reads: [string, number][] = [];
		for (const watch of ["w1", "w2"])
			world.answers.set(watch, () => {
				reads.push([watch, world.now - start]);
				const state = world.now - start >= 2 * TICK_MS ? "CLOSED" : "OPEN";
				return { kind: "read", snapshot: snapshot({ ...(world.now > start ? FAILED : RUNNING), state }) };
			});
		// Twice: the second event of the same news tells nothing.
		world.events = [10_000, 20_000].map((at) => ({ at: start + at, url: "https://github.com/acme/shop/pull/123" }));
		await runWhileWatched(deps());
		assert.deepEqual(reads, [
			["w1", 0],
			["w2", 0],
			["w1", 10_000],
			["w1", 20_000],
			["w1", TICK_MS],
			["w2", TICK_MS],
			["w1", 2 * TICK_MS],
			["w2", 2 * TICK_MS],
		]);
		assert.equal(world.sent.filter((each) => each.session === "s1" && /1 failed/.test(each.text)).length, 1);
	});

	it("counts no failed read between ticks", async () => {
		const row = watching("w1", RUNNING);
		const nextAt = (world.now + TICK_MS / 2) as WatchRecord["nextAt"];
		world.table.set("s1/w1", { ...row, nextAt });
		world.answers.set("w1", { kind: "failed", problem: "failed", detail: "HTTP 502" });
		await tick(deps(), await deps().list(), new Set([row.url]));
		assert.equal(world.reads.length, 1);
		assert.deepEqual([world.table.get("s1/w1")!.failures, world.table.get("s1/w1")!.nextAt], [0, nextAt]);
	});
});
