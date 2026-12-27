// The event listeners (`listeners.ts`) with a stand-in for gh: an event ends the wait early and names its pull request;
// a burst is one answer; one listener per pull request; one that ended is tried again later; an unwatched pull request's
// subscription is given back, unless the whole loop stops.

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT, type Context, withCancel } from "@earendil-works/pi-roam/v1";
import { EventListeners, type Listened, RETRY_MS, SETTLE_MS } from "../listeners.ts";
import type { WatchRecord } from "../store.ts";

const ONE = "https://github.com/acme/shop/pull/1";
const TWO = "https://github.com/acme/shop/pull/2";

/** A gh listening: hears an event, or ends. */
type Listening = { readonly url: string; readonly heard: () => void; readonly end: (how: Listened) => void };

let now: number;
let listening: Listening[];
let unsubscribed: string[];
let slept: number[];
let loop: ReturnType<typeof withCancel>;
let listeners: EventListeners;

beforeEach(() => {
	now = 0;
	listening = [];
	unsubscribed = [];
	slept = [];
	loop = withCancel(BACKGROUND_CONTEXT);
	listeners = new EventListeners(
		{
			now: () => now,
			// The settling passes at once; a wait for the tick lasts until it is cut short.
			sleep: (ms, context) => {
				slept.push(ms);
				return ms === SETTLE_MS ? Promise.resolve() : aborted(context);
			},
			listen: (watch, heard, context) =>
				new Promise((resolve) => {
					listening.push({ url: watch.url, heard, end: resolve });
					aborted(context).catch(() => resolve("ended"));
				}),
			unsubscribe: async (watch) => void unsubscribed.push(watch.url),
		},
		loop.context,
	);
});

/** Rejects once `context` aborts. */
function aborted(context: Context): Promise<never> {
	return new Promise((_resolve, reject) => {
		const signal = context.abortSignal!;
		if (signal.aborted) reject(signal.reason);
		signal.addEventListener("abort", () => reject(signal.reason), { once: true });
	});
}

/** Lets what was started run. */
const settled = () => new Promise((resolve) => setImmediate(resolve));

const watch = (url: string) => ({ url }) as WatchRecord;

describe("the event listeners", () => {
	it("ends a wait at an event, answering a burst once", async () => {
		listeners.follow([watch(ONE), watch(TWO)]);
		const waiting = listeners.wait(60_000);
		await settled();
		for (let event = 0; event < 3; event++) listening[1]!.heard();
		assert.deepEqual(await waiting, new Set([TWO]));
		assert.deepEqual(slept, [60_000, SETTLE_MS]);
		// Heard while nobody waited (during a look): the next wait answers it.
		listening[0]!.heard();
		assert.deepEqual(await listeners.wait(60_000), new Set([ONE]));
	});

	it("listens once per pull request, and only on github.com", () => {
		listeners.follow([watch(ONE), watch(ONE), watch("https://ghe.acme.test/acme/shop/pull/1"), watch("")]);
		listeners.follow([watch(ONE)]);
		assert.deepEqual(
			listening.map((each) => each.url),
			[ONE],
		);
	});

	it("listens again at once when its time is up, and later when it ended", async () => {
		listeners.follow([watch(ONE)]);
		listening[0]!.end("timeUp");
		await settled();
		assert.equal(listening.length, 2);
		listening[1]!.end("ended");
		await settled();
		now = RETRY_MS - 1;
		listeners.follow([watch(ONE)]);
		assert.equal(listening.length, 2);
		now = RETRY_MS;
		listeners.follow([watch(ONE)]);
		assert.equal(listening.length, 3);
		assert.deepEqual(unsubscribed, []);
	});

	it("gives back the subscription of a pull request no longer watched, not those of a loop that stops", async () => {
		listeners.follow([watch(ONE), watch(TWO)]);
		listeners.follow([watch(TWO)]);
		await settled();
		assert.deepEqual(unsubscribed, [ONE]);
		loop.cancel(new Error("stop"));
		await listeners.close();
		assert.deepEqual(unsubscribed, [ONE]);
		await assert.rejects(listeners.wait(60_000), /stop/);
	});
});
