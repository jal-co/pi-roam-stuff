// The rule that makes the checklist used: work that runs on past a few rounds of tool calls is held back once, until
// there is a list. Once per request, so a session that can't keep one is never stuck.

import { inputAuthor } from "@earendil-works/pi-roam/v1/harness";
import { UPDATE_TOOL } from "./contract.ts";

/** How many rounds of tool calls a request gets before it counts as work of several steps. Calls made together are one. */
export const FREE_ROUNDS = 3;

export const ASK_FOR_LIST =
	`checklist: this is work of several steps and the person can't see where it stands. Call ${UPDATE_TOOL} with ` +
	"the steps (what is done, what you are doing, what is left), and in the same message make this call again.";

/** The update tool as a script calls it, by either of its names. */
const IN_SCRIPT = new RegExp(UPDATE_TOOL.replaceAll("__", "(?:__|\\.)"));

type Entry = Parameters<typeof inputAuthor>[0] & {
	readonly model?: readonly { readonly role: string; readonly content?: unknown }[];
};
type Page = { readonly items: readonly Entry[]; readonly next?: unknown };
type Block = {
	readonly type: string;
	readonly id?: string;
	readonly name?: string;
	readonly arguments?: unknown;
	readonly text?: string;
};
type Call = { readonly id: string; readonly name: string; readonly parent?: unknown };

const blocks = (entry: Entry): readonly Block[] => {
	const content = entry.model?.[0]?.content;
	return Array.isArray(content) ? (content as Block[]) : [];
};

const setsList = ({ name, arguments: args }: Block) =>
	name === UPDATE_TOOL || (name === "codemode" && IN_SCRIPT.test(JSON.stringify(args ?? "")));

/**
 * Whether tool call `call` waits for a list. Read from the conversation's entries, newest first, back to where the work
 * under way began: a list set since then, or having asked once, lets everything through. Of calls made together only the
 * first waits, so one is made again and not all. A script's own calls pass: the script was the call.
 */
export async function needsList(call: Call, read: (cursor: never) => Promise<Page>): Promise<boolean> {
	if (call.parent !== undefined || call.name === UPDATE_TOOL) return false;
	let cursor: unknown;
	let rounds = 0;
	/** Past the newest request: older rounds are not this request's, but a list from the same run still counts. */
	let asked = false;
	/** The entry before a request says whether the agent was still at work when it came. */
	let atRequest = false;
	for (let page = 0; page < 20; page++) {
		const found = await read(cursor as never);
		for (const entry of found.items) {
			const author = inputAuthor(entry);
			if (author !== undefined) {
				// A subagent's report or note is part of the work under way.
				if (author.kind === "subagent" || author.kind === "conversation") continue;
				if (!asked && rounds <= FREE_ROUNDS) return false;
				asked = true;
				atRequest = true;
				continue;
			}
			const role = entry.model?.[0]?.role;
			if (role !== "assistant" && role !== "toolResult") continue;
			if (atRequest && role === "assistant") return true;
			atRequest = false;
			if (role === "toolResult") {
				if (blocks(entry).some(({ text }) => text?.includes(ASK_FOR_LIST))) return false;
				continue;
			}
			const calls = blocks(entry).filter(({ type }) => type === "toolCall");
			if (calls.some(setsList)) return false;
			if (asked || calls.length === 0) continue;
			if (rounds === 0 && calls[0]?.id !== call.id) return false;
			rounds++;
		}
		cursor = found.next;
		if (cursor === undefined) break;
	}
	return asked;
}
