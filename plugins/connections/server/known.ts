// What mails and files are called, learned from the services' answers, so that a question can name them. Kept in memory
// for the chat the answer went to, and for no other: a name says something about a mail too. Nothing is fetched for it,
// so an agent learns no name before a person said yes.

import { type About, namedIn, type What } from "../about.ts";
import type { AccountId } from "../activity.ts";
import { isRecord } from "../json.ts";
import { builtIn, type ServiceId } from "../services.ts";
import { plain } from "./directory.ts";

const MOST = 3000;
type Json = Readonly<Record<string, unknown>>;
type Call = { readonly service: ServiceId; readonly tool: string; readonly arguments: Json };
/** Whose answer it is. */
type At = { readonly session: string; readonly account: AccountId };

/** What a tool answered, as fields. */
function dataOf(result: Json): Json {
	if (isRecord(result.structuredContent)) return result.structuredContent;
	const [first] = Array.isArray(result.content) ? result.content : [];
	try {
		const read: unknown = isRecord(first) && typeof first.text === "string" ? JSON.parse(first.text) : undefined;
		if (isRecord(read)) return read;
	} catch {
		// Words, not fields.
	}
	return {};
}
const records = (value: unknown): Json[] => (Array.isArray(value) ? value.filter(isRecord) : []);

export class Known {
	readonly #names = new Map<string, About>();

	learn(at: At, { arguments: args, service, tool }: Call, result: Json): void {
		const known = builtIn(service);
		if (!known || at.session === "" || result.isError === true) return;
		const data = dataOf(result);
		const put = (what: What, id: unknown, title: unknown, from?: unknown, date?: unknown) =>
			this.#put(at, what, id, { title, from, date });
		const file = (id: unknown, { modifiedTime, title }: Json) => put("file", id, title, undefined, modifiedTime);

		if (known === "gmail") {
			const mail = (what: What, id: unknown, { date, sender, subject }: Json) =>
				put(what, id, subject, sender, date);
			if (tool === "search_threads" || tool === "get_thread")
				for (const thread of tool === "get_thread" ? [data] : records(data.threads)) {
					const mails = records(thread.messages);
					for (const one of mails) mail("mail", one.id, one);
					const last = mails.at(-1);
					if (last) mail("thread", thread.id, last);
				}
			else if (tool === "get_message") mail("mail", data.id, data);
			else if (tool === "list_drafts" || tool === "get_draft")
				for (const draft of tool === "get_draft" ? [data] : records(data.drafts)) {
					mail("draft", draft.id, draft);
					mail("mail", draft.messageId, draft);
				}
		} else if (known === "outlook") {
			const mails = (all: readonly Json[]) => {
				for (const { conversationId, from, id, received, subject } of all) {
					put("mail", id, subject, from, received);
					put("thread", conversationId, subject, from, received);
				}
			};
			// The newest last: a conversation is named after it.
			if (tool === "search_messages") mails(records(data.messages).reverse());
			else if (tool === "get_conversation") mails(records(data.messages));
			else if (tool === "get_message") mails([data]);
			else if (tool === "list_drafts" || tool === "get_draft")
				for (const { draftId, received, subject } of tool === "get_draft" ? [data] : records(data.drafts))
					put("draft", draftId, subject, undefined, received);
			else if (tool === "list_folders") for (const { id, name } of records(data.folders)) put("folder", id, name);
		} else if (known === "drive") {
			if (tool === "search_files" || tool === "list_recent_files")
				for (const one of records(data.files)) file(one.id, one);
			else if (tool === "get_file_metadata" || tool === "download_file_content") file(data.id, data);
			// This answer doesn't repeat which file it is.
			else if (tool === "read_file_content") file(args.fileId, data);
			else if (tool === "list_shared_drives")
				for (const { id, name } of records(data.sharedDrives)) put("sharedDrive", id, name);
			else if (tool === "get_shared_drive_metadata") put("sharedDrive", data.id, data.name);
		} else if (known === "onedrive") {
			const all = tool === "search_files" || tool === "list_folder" ? records(data.files) : [];
			for (const { changed, folder, id, name } of tool === "get_file" ? [data] : all)
				put(folder === undefined ? "file" : "folder", id, name, undefined, changed);
		}
	}

	/** What a call is about, `undefined` when nothing here says it. */
	of(at: At, { arguments: args, service }: Pick<Call, "arguments" | "service">): About | undefined {
		const named = namedIn(service, args);
		return named && this.#names.get(keyOf(at, named.what, named.id));
	}

	#put(at: At, what: What, id: unknown, given: { title: unknown; from: unknown; date: unknown }): void {
		if (typeof id !== "string" || id === "") return;
		const key = keyOf(at, what, id);
		const before = this.#names.get(key);
		const title = plain(given.title, 200) || (before?.title ?? "");
		const from = plain(given.from, 200) || before?.from;
		const date = plain(given.date, 40) || before?.date;
		if (title === "" && !from) return;
		// The latest last: the oldest go first when there are too many.
		this.#names.delete(key);
		this.#names.set(key, { what, title, ...(from ? { from } : {}), ...(date ? { date } : {}) });
		for (const old of this.#names.keys()) {
			if (this.#names.size <= MOST) break;
			this.#names.delete(old);
		}
	}
}
/** A file has one ID wherever it is opened: what Drive called it holds for Docs too. A mail's counts in its mailbox. */
const keyOf = ({ account, session }: At, what: What, id: string) =>
	JSON.stringify([session, what === "file" || what === "sharedDrive" ? "" : account, what, id]);
