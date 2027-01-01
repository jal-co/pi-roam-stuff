// In a session: reads what its conversations stored, a few seconds after it did, and reports what got in the way. It adds
// nothing to the prompt and holds no call up.
import { setTimeout as delay } from "node:timers/promises";
import { awaitWithContext, type Context, contribute, defineFacet, type Reference, reportError, withCancel } from "@earendil-works/pi-roam/v1";
import { type ConversationId, type Cursor, type EntryId, type EntryRecord, withChordHost, WorkerBusy, WorkerRuntime } from "@earendil-works/pi-roam/v1/worker";
import { type OpenHarness, SessionHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { asksOf } from "./ask-model.ts";
import { failuresIn, type Said, saidIn } from "./detect.ts";
import { JUDGE_PROMPT, judgeText, readJudged } from "./judge.ts";
import { type Known, Reports, type Sighting } from "./own.ts";
import { frictionPlugin } from "./plugin.ts";

const MODEL = process.env.FRICTION_MODEL ?? "claude-haiku-5-5";
const ASK_MS = 30_000;
/** What is stored in this time is read at once. */
const WAIT_MS = Number(process.env.FRICTION_WAIT_MS ?? 5_000);
const PAGE = 100;
/** Entries read again before the new ones: the calls they answer, and what the agent said before a message. */
const BEFORE = 60;
const BATCH = 20;
/** Of a conversation from before the plugin, this much is read. */
const FIRST_MS = 14 * 86_400_000;

export default defineFacet((host) => {
	contribute(host, frictionPlugin.id("watch"), (self) => {
		const runtime = self.registry(WorkerRuntime);
		const harness = self.registry(SessionHarness);
		const asks = asksOf(self);
		const busy = self.writable(0);
		self.contribute(WorkerBusy, busy);

		/** What the small model finds in what people said. Throws when none could be asked. */
		const judge = async (said: readonly Said[], known: readonly Known[], ctx: Context): Promise<Sighting[]> => {
			let failed: unknown = new Error(`no provider here offers ${MODEL}`);
			for await (const ask of asks(MODEL, withChordHost(runtime.value.host, ctx))) {
				const timeout = AbortSignal.timeout(ASK_MS);
				try {
					const answer = await ask(
						{ systemPrompt: JUDGE_PROMPT, messages: [{ role: "user", content: judgeText(said, known), timestamp: Date.now() }] },
						{ signal: ctx.abortSignal === undefined ? timeout : AbortSignal.any([ctx.abortSignal, timeout]), reasoning: "low", cacheRetention: "none" },
					);
					if (timeout.aborted) throw new Error("the model took too long");
					if (answer.stopReason === "error" || answer.stopReason === "aborted") throw new Error(answer.errorMessage ?? "the model was stopped");
					return readJudged(answer.content.map((part) => (part.type === "text" ? part.text : "")).join(""), said, known);
				} catch (error) {
					ctx.abortSignal?.throwIfAborted();
					failed = error;
				}
			}
			throw failed;
		};

		self.onLive(async (ctx) => {
			const reports: Reference<typeof Reports> = runtime.value.host.hold(Reports, {}, ctx);
			/** The next entry to read of each conversation. */
			const places = new Map<ConversationId, number>();
			const waiting = new Set<ConversationId>();
			let reading = false;

			/** Reads what is new in a conversation a page at a time: what tools answered can be large. */
			const read = async (open: OpenHarness, id: ConversationId) => {
				const conversation = await open.durable.conversation(id, ctx);
				if (conversation === undefined) return;
				const stored = places.get(id) ?? (await reports.next({ conversation: String(id) }, ctx));
				const since = stored === null ? Date.now() - FIRST_MS : 0;
				const start = (stored ?? 0) as EntryId;
				let tail: EntryRecord[] = start === 0 ? [] : (await conversation.entries({ maxEntryId: (start - 1) as EntryId, order: "descending" }, BEFORE, undefined, ctx)).items.toReversed();
				let cursor: Cursor | undefined;
				do {
					const page = await conversation.entries({ minEntryId: start, order: "ascending" }, PAGE, cursor, ctx);
					const [first] = page.items;
					if (first === undefined) return;
					const entries = [...tail, ...page.items];
					const failures = failuresIn(entries, first.id).filter(({ at }) => at > since);
					const said = saidIn(entries, first.id).filter(({ at }) => at > since);
					const words = said.length === 0 ? undefined : await heard(said);
					const next = page.items.at(-1)!.id + 1;
					// A short page without anything in it is read again after a restart, which finds as little.
					if (words !== undefined || failures.length > 0 || page.next !== undefined)
						await reports.report({ conversation: String(id), next, seen: [...failures, ...(words?.seen ?? [])], ...(words && { unchecked: words.unchecked }) }, ctx);
					places.set(id, next);
					tail = entries.slice(-BEFORE);
					cursor = page.next;
				} while (cursor !== undefined);
			};

			/** What people said, checked. Messages no model could check are let go: the page says so. */
			const heard = async (said: readonly Said[]): Promise<{ readonly seen: Sighting[]; readonly unchecked: string | null }> => {
				const seen: Sighting[] = [];
				try {
					const known = await reports.known({}, ctx);
					for (let at = 0; at < said.length; at += BATCH) seen.push(...(await judge(said.slice(at, at + BATCH), known, ctx)));
					return { seen, unchecked: null };
				} catch (error) {
					ctx.abortSignal?.throwIfAborted();
					return { seen, unchecked: (error instanceof Error ? error.message : String(error)).slice(0, 300) };
				}
			};

			const readSoon = (ids: Iterable<ConversationId>) => {
				for (const id of ids) waiting.add(id);
				if (reading || waiting.size === 0) return;
				reading = true;
				busy.set(1);
				void (async () => {
					try {
						while (waiting.size > 0) {
							await awaitWithContext(delay(WAIT_MS), ctx);
							const open = harness.value;
							if (open === undefined || open.closing) break;
							const now = [...waiting];
							waiting.clear();
							for (const id of now) await read(open, id);
						}
					} catch (error) {
						if (!ctx.abortSignal?.aborted) reportError("friction: reading a conversation", error, ctx);
					} finally {
						reading = false;
						if (!ctx.abortSignal?.aborted) busy.set(0);
					}
				})();
			};

			let commits: { detach(): void } | undefined;
			const attach = async (open: OpenHarness | undefined) => {
				commits?.detach();
				commits = undefined;
				if (open === undefined || open.closing) return;
				commits = open.durable.observeCommits({
					advance: ({ changes }) => readSoon(changes.flatMap((change) => (change.type === "entry" ? [change.value.conversationId] : []))),
					end: () => {},
				});
				const ids: ConversationId[] = [];
				let cursor: Cursor | undefined;
				do {
					const page = await open.durable.commit((tx) => tx.scanConversations({}, PAGE, cursor), ctx);
					ids.push(...page.items.map(({ id }) => id));
					cursor = page.next;
				} while (cursor !== undefined);
				readSoon(ids);
			};

			const { context: watching, cancel } = withCancel(ctx);
			const watch = await harness.watch(watching);
			try {
				watch.start(async () => attach(harness.value));
				await attach(harness.value);
				await new Promise<void>((resolve) => {
					if (ctx.abortSignal?.aborted) resolve();
					else ctx.abortSignal?.addEventListener("abort", () => resolve(), { once: true });
				});
			} finally {
				cancel();
				commits?.detach();
				await watch.stop().catch(() => {});
				reports.release();
			}
		});
	});
});
