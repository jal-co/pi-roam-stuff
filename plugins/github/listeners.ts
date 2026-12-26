// GitHub's events for the watched pull requests: one `gh event listen` per pull request on github.com, while it is
// watched. An event carries no news of its own: it only names a pull request to look at now, instead of at the next
// tick (`watch-loop.ts`), so a repeated event tells nothing twice and a missed one waits for the tick. A listener that
// ends (gh too old, the account without events, its subscriptions used up, the machine gone) is tried again later;
// until then the ticks do its work. Everything it touches comes in `ListenerDeps`, so the tests run it without gh.

import { type Context, withCancel } from "@earendil-works/pi-roam/v1";
import { repositoryOf } from "./gh-parse.ts";
import type { WatchRecord } from "./store.ts";

/** How long after a listener ended by itself it is tried again. */
export const RETRY_MS = 30 * 60_000;

/** How long to wait after an event before looking: check suites finish in bursts, and one look tells them all. */
export const SETTLE_MS = 2_000;

/** How a listener ended: its time was up (listen again), or it can't listen now. */
export type Listened = "timeUp" | "ended";

/** What the listeners work with. */
export type ListenerDeps = {
	readonly now: () => number;
	/** Waits `ms`; rejects when `context` aborts. */
	readonly sleep: (ms: number, context: Context) => Promise<void>;
	/** Listens to `watch`'s pull request, calling `heard` at each event and each time it starts to hear them. */
	readonly listen: (watch: WatchRecord, heard: () => void, context: Context) => Promise<Listened>;
	/** Gives back the subscription to `watch`'s pull request: an account holds a limited number. */
	readonly unsubscribe: (watch: WatchRecord, context: Context) => Promise<void>;
};

type Listener = { readonly stop: () => void; readonly done: Promise<void> };

/** The listeners of one run of the loop (see the file's head); `context` ends them all. */
export class EventListeners {
	readonly #deps: ListenerDeps;
	readonly #context: Context;
	readonly #listeners = new Map<string, Listener>();
	readonly #retryAt = new Map<string, number>();
	#heard = new Set<string>();
	#wake: (() => void) | undefined;

	constructor(deps: ListenerDeps, context: Context) {
		this.#deps = deps;
		this.#context = context;
	}

	/** Listens to the pull requests of `watches`, and no longer to any other. */
	follow(watches: readonly WatchRecord[]): void {
		const wanted = new Map(watches.filter(hasEvents).map((watch) => [watch.url, watch]));
		for (const [url, listener] of this.#listeners) if (!wanted.has(url)) listener.stop();
		for (const url of this.#retryAt.keys()) if (!wanted.has(url)) this.#retryAt.delete(url);
		for (const [url, watch] of wanted) {
			if (this.#listeners.has(url) || (this.#retryAt.get(url) ?? 0) > this.#deps.now()) continue;
			this.#listeners.set(url, this.#start(url, watch));
		}
	}

	/** Waits `ms`, or until just after an event: the addresses of the pull requests heard since the last wait. */
	async wait(ms: number): Promise<ReadonlySet<string>> {
		if (this.#heard.size === 0) {
			const waiting = withCancel(this.#context);
			this.#wake = () => waiting.cancel(new Error("github: an event"));
			try {
				await this.#deps.sleep(ms, waiting.context);
			} catch (error) {
				this.#context.abortSignal?.throwIfAborted();
				if (this.#heard.size === 0) throw error;
			} finally {
				this.#wake = undefined;
			}
		}
		if (this.#heard.size > 0) await this.#deps.sleep(SETTLE_MS, this.#context);
		const heard = this.#heard;
		this.#heard = new Set();
		return heard;
	}

	/** Stops every listener and waits until each has ended. */
	async close(): Promise<void> {
		const listeners = [...this.#listeners.values()];
		for (const { stop } of listeners) stop();
		await Promise.all(listeners.map(({ done }) => done));
	}

	#start(url: string, watch: WatchRecord): Listener {
		const own = withCancel(this.#context);
		const heard = () => {
			if (own.context.abortSignal?.aborted) return;
			this.#heard.add(url);
			this.#wake?.();
		};
		const run = async () => {
			try {
				while ((await this.#deps.listen(watch, heard, own.context)) === "timeUp");
			} catch {
				// Not told: the ticks read this pull request as before.
			}
			if (!own.context.abortSignal?.aborted) this.#retryAt.set(url, this.#deps.now() + RETRY_MS);
			else if (!this.#context.abortSignal?.aborted) {
				// No longer watched. (When the whole loop stops, the next one uses the subscription again.)
				try {
					await this.#deps.unsubscribe(watch, this.#context);
				} catch {
					// It expires within a day.
				}
			}
			this.#listeners.delete(url);
		};
		return { stop: () => own.cancel(new Error("github: no longer watched")), done: run() };
	}
}

/** Whether GitHub sends events for `watch`'s pull request: only github.com does. */
function hasEvents(watch: WatchRecord): boolean {
	return watch.url !== "" && repositoryOf(watch.url)?.host === "github.com";
}
