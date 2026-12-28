// The words of the chats that were put away. Pi Roam reads an archived chat for nobody and leaves it out of its search,
// so what was said is kept here as a chat goes: people's and the agent's words, no tool output. The chat itself stays
// Pi Roam's, whole. Chats archived before this, or by Pi Roam's own Archive, have none here. A chat removed for good takes
// its words with it.
import { arr, type Ctx, type FacetHost, gt, method, obj, type PiRoamPrincipal, query, SessionId, str, withTicks, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, ROOT_MAIN } from "@earendil-works/pi-roam/v1/sessions";
import { hasWord } from "./history.ts";
import { commandPlugin } from "./plugin.ts";

const Heard = obj({ session: SessionId, has: arr(str()), snippet: str() });

/** It checks no caller: the board asks only about chats the caller's own list gave. */
export const ChatWords = commandPlugin.local("chat-words", {
	version: 1,
	params: {},
	members: {
		keep: method(obj({ session: SessionId, text: str() })),
		/** For each of `sessions` kept: which of `words` it has, and the text around the first. */
		find: method(obj({ words: arr(str()), sessions: arr(SessionId) }), arr(Heard)),
		/** Removes the words of `session`. Safe to repeat. */
		forget: method(obj({ session: SessionId })),
		/** Removes the words of every chat removed for good; an archived one keeps its. It reads every row. */
		forgetGone: method(obj({})),
	},
});

const Words = commandPlugin.table("chat-words-kept", { version: 1, columns: { session: SessionId, text: str() }, key: ["session"] });

export function serveChatWords(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(ChatWords, (_params, self) => {
		const kept = self.table(Words);
		return {
			keep: (row, ctx) =>
				self.tx(async (tx) => {
					tx.put(kept, row);
					return null;
				}, ctx),
			find: ({ words, sessions }, ctx) =>
				self.tx(async (tx) => {
					const found = [];
					for (const session of sessions) {
						const text = (await tx.get(kept, { session }))?.text;
						if (text === undefined) continue;
						const lower = text.toLowerCase();
						const has = words.filter((word) => hasWord(lower, word));
						found.push({ session, has, snippet: has[0] === undefined ? "" : around(text, lower.indexOf(has[0])) });
					}
					return found;
				}, ctx),
			forget: ({ session }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(kept, { session });
					return null;
				}, ctx),
			forgetGone: async (_args, ctx) => {
				const things = await ctx.get(Things, {});
				// SAFETY: below every id, never read as one.
				let after = "" as SessionId;
				for (;;) {
					const next = query(Words).where((row) => gt(row.session, after)).orderBy((row) => row.session, "asc");
					const sessions = await self.tx(async (tx) => (await tx.page(kept, next, PAGE)).items.map((row) => row.session), ctx);
					if (sessions.length === 0) return null;
					const here = await things.archivedOf({ workspaces: sessions.map(rowOf) }, ctx);
					const gone = sessions.filter((session) => !here.some((row) => row.workspace === rowOf(session)));
					await self.tx(async (tx) => {
						for (const session of gone) tx.delete(kept, { session });
					}, ctx);
					after = sessions.at(-1)!;
				}
			},
		};
	});
}

const rowOf = (session: SessionId): WorkspaceId => {
	const id: string = session;
	// SAFETY: a session's row in its workspace has the session's id.
	return id as WorkspaceId;
};

/** How many chats' words are read at once: each may be `MOST` long. */
const PAGE = 20;

const around = (text: string, at: number): string => {
	const from = Math.max(0, at - 50);
	return `${from > 0 ? "…" : ""}${text.slice(from, at + 110).replace(/\s+/g, " ").trim()}${at + 110 < text.length ? "…" : ""}`;
};

/** The newest this many characters of a chat are kept. */
const MOST = 2_000_000;

/** What was said in `session`'s main conversation, oldest first; `undefined` where the caller may not read it. */
export async function wordsSaid(session: SessionId, ctx: Ctx<PiRoamPrincipal>): Promise<string | undefined> {
	const chat = withTicks(await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN }), "read");
	if (chat === undefined) return undefined;
	const said: string[] = [];
	let size = 0;
	let before: number | undefined;
	for (;;) {
		const page = await chat.entries({ order: "descending", limit: 100, ...(before === undefined ? {} : { maxEntry: before as never }) }, ctx);
		for (const item of page.items) {
			const text = textOf(item);
			said.push(text);
			size += text.length;
		}
		const ids = page.items.map((item) => (item as { id: number }).id);
		const oldest = Math.min(...ids);
		if (!page.more || ids.length === 0 || oldest <= 1 || size > MOST) break;
		before = oldest - 1;
	}
	return said.filter(Boolean).reverse().join("\n").slice(-MOST);
}

type Entry = { readonly model?: readonly { readonly role?: string; readonly content?: string | readonly { readonly type: string; readonly text?: string }[] }[] };

function textOf(item: unknown): string {
	const message = (item as Entry).model?.[0];
	if (message === undefined || (message.role !== "user" && message.role !== "assistant")) return "";
	const { content = "" } = message;
	const text = typeof content === "string" ? content : content.flatMap((part) => (part.type === "text" ? [part.text ?? ""] : [])).join("\n");
	return text.replace(/^<sender\b[^>]*?(\/>|>[^]*?<\/sender>)\s*/, "").trim();
}
