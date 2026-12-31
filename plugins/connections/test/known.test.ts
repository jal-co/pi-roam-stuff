// What a question can say a call is about: names from earlier answers in the same chat, and none from anywhere else.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { AccountId } from "../activity.ts";
import { Known } from "../server/known.ts";
import type { ServiceId } from "../services.ts";

const at = (session = "s1", account = "a1") => ({ session, account: account as AccountId });
const call = (service: string, tool: string, args: object = {}) => ({
	service: service as ServiceId,
	tool,
	arguments: args as Record<string, unknown>,
});
const answer = (structuredContent: object) => ({ structuredContent });

it("knows a conversation of Gmail by its latest mail, in that chat and mailbox alone", () => {
	const known = new Known();
	const messages = [
		{ id: "m1", subject: "Offer", sender: "maria@example.com", date: "2026-12-01" },
		{ id: "m2", subject: "Re: Offer", sender: "me@example.com", date: "2026-12-02" },
	];
	known.learn(at(), call("gmail", "search_threads"), answer({ threads: [{ id: "t1", messages }] }));
	const read = call("gmail", "get_thread", { threadId: "t1" });
	assert.deepEqual(known.of(at(), read), {
		what: "thread",
		title: "Re: Offer",
		from: "me@example.com",
		date: "2026-12-02",
	});
	assert.equal(known.of(at(), call("gmail", "get_message", { messageId: "m1" }))?.title, "Offer");
	assert.equal(known.of(at("s2"), read), undefined);
	assert.equal(known.of(at("s1", "a2"), read), undefined);
	assert.equal(known.of(at(), call("gmail", "get_thread", { threadId: "other" })), undefined);
});

it("knows Outlook's mails and conversations", () => {
	const known = new Known();
	const one = (id: string, subject: string) => ({ id, conversationId: "c1", subject, from: "Maria <m@example.com>" });
	known.learn(
		at(),
		call("outlook", "search_messages"),
		answer({ messages: [one("m2", "Re: Plan"), one("m1", "Plan")] }),
	);
	assert.equal(known.of(at(), call("outlook", "get_conversation", { conversationId: "c1" }))?.title, "Re: Plan");
	assert.equal(known.of(at(), call("outlook", "get_message", { messageId: "m1" }))?.title, "Plan");
	assert.equal(known.of(at(), call("chat", "list_messages", { conversationId: "c1" })), undefined);
});

it("knows a file Drive found when Docs reads it, and OneDrive's files from its folders", () => {
	const known = new Known();
	known.learn(at(), call("drive", "search_files"), answer({ files: [{ id: "f1", title: "Budget" }] }));
	const docs = call("docs", "read_doc", { documentId: "f1" });
	assert.deepEqual(known.of(at("s1", "a2"), docs), { what: "file", title: "Budget" });
	const files = [
		{ id: "o1", name: "Notes.docx", changed: "2026-12-01" },
		{ id: "o2", name: "Clients", folder: { items: 2 } },
	];
	known.learn(at(), call("onedrive", "search_files"), answer({ files }));
	assert.equal(known.of(at(), call("onedrive", "read_file", { fileId: "o1" }))?.title, "Notes.docx");
	assert.equal(known.of(at(), call("onedrive", "list_folder", { folderId: "o2" }))?.title, "Clients");
});

it("learns nothing from a failed answer, and shows hidden characters as nothing", () => {
	const known = new Known();
	const args = { messageId: "m1" };
	const mail = { id: "m1", subject: "Of\u202efer\n\nnow", sender: "" };
	known.learn(at(), call("gmail", "get_message", args), { ...answer(mail), isError: true });
	assert.equal(known.of(at(), call("gmail", "get_message", args)), undefined);
	known.learn(at(), call("gmail", "get_message", args), answer(mail));
	assert.equal(known.of(at(), call("gmail", "get_message", args))?.title, "Of fer now");
});
