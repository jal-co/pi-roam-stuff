// Outlook's mail: finding and reading, drafts, and sending one mail after a person's yes to exactly that one.
import { invalid } from "@earendil-works/pi-roam/v1";
import { isRecord } from "../json.ts";
import { type Mail, mailOfOutlookDraft, SEND_TOOL } from "../mail.ts";
import type { Read } from "./calls.ts";
import { ServiceError } from "./failures.ts";
import { contentOf, mustBeReadable } from "./file-text.ts";
import {
	answer,
	type Graph,
	type GraphTools,
	LIMIT,
	limitOf,
	listIn,
	NEXT,
	nextOf,
	part,
	quoted,
	string,
	strings,
	takes,
	textIn,
	tidy,
	yesNo,
} from "./graph.ts";

type Json = Record<string, unknown>;

const AS_TEXT = { Prefer: 'outlook.body-content-type="text"' };
const LISTED =
	"id,conversationId,subject,from,toRecipients,ccRecipients,receivedDateTime,isRead,isDraft,hasAttachments,bodyPreview,webLink";
const MOST_BYTES = 10 * 1024 * 1024;
const ADDRESSES = "Plain addresses, such as user@example.com";
const MESSAGE = string("The mail's id, from search_messages or get_conversation");

const no = (why: string) => new ServiceError(why, undefined, true);
const addressIn = (one: unknown): string =>
	isRecord(one) && isRecord(one.emailAddress) ? textIn(one.emailAddress.address) : "";
const personIn = (one: unknown): string => {
	const address = addressIn(one);
	const name = isRecord(one) && isRecord(one.emailAddress) ? textIn(one.emailAddress.name) : "";
	return name && name !== address ? `${name} <${address}>` : address;
};
const everyone = (list: unknown, how: (one: unknown) => string) => (Array.isArray(list) ? list.map(how) : []);
const bodyIn = (body: unknown) => (isRecord(body) ? textIn(body.content).trim() : "");

const mailOf = (message: Json, more: Json = {}): Json =>
	tidy({
		id: message.id,
		conversationId: message.conversationId,
		subject: message.subject,
		from: personIn(message.from),
		to: everyone(message.toRecipients, personIn),
		cc: everyone(message.ccRecipients, personIn),
		received: message.receivedDateTime,
		unread: message.isRead === false || undefined,
		draft: message.isDraft || undefined,
		hasAttachments: message.hasAttachments || undefined,
		preview: message.bodyPreview,
		link: message.webLink,
		...more,
	});
const attachmentsOf = async (messageId: unknown, graph: Graph) =>
	listIn(
		await graph.get(`/me/messages/${part(messageId)}/attachments`, {
			$select: "id,name,contentType,size,isInline",
			$top: 100,
		}),
	);

const to = (list: unknown): Json[] => {
	const all = Array.isArray(list) ? list : [];
	return all.map((address) => {
		if (!/^[^\s@<>,;]+@[^\s@<>,;]+$/.test(String(address))) throw no(`"${address}" is no plain address`);
		return { emailAddress: { address } };
	});
};
const escaped = (text: string) =>
	text.replace(/[&<>"]/g, (one) => `&#${one.codePointAt(0)};`).replace(/\r\n?|\n/g, "<br>");

/** A draft that answers a mail, with Outlook's own marks of a conversation. */
const replyTo = (messageId: unknown, graph: Graph, all = false) =>
	graph.post(`/me/messages/${part(messageId)}/${all ? "createReplyAll" : "createReply"}`, {});

/** The newest mail of a conversation: the one to answer. */
async function newestIn(conversationId: unknown, graph: Graph): Promise<unknown> {
	const query = {
		$filter: `conversationId eq ${quoted(conversationId)}`,
		$select: "id,isDraft,receivedDateTime",
		$top: 100,
	};
	const newest = listIn(await graph.get("/me/messages", query))
		.filter((one) => one.isDraft !== true)
		.sort((a, b) => textIn(b.receivedDateTime).localeCompare(textIn(a.receivedDateTime)))[0];
	if (!newest) throw no("Pi can't find this conversation");
	return newest.id;
}

const attached = (list: unknown): Json[] =>
	(Array.isArray(list) ? list.filter(isRecord) : []).map(({ content, filename, mimeType }) => ({
		"@odata.type": "#microsoft.graph.fileAttachment",
		name: filename,
		contentType: mimeType,
		contentBytes: textIn(content).replaceAll("-", "+").replaceAll("_", "/"),
	}));

async function send(args: Json, graph: Graph): Promise<Json> {
	const sent = answer({ done: "The mail is sent" });
	const out = async (id: unknown) => {
		graph.going = true;
		await graph.post(`/me/messages/${part(id)}/send`, {});
		return sent;
	};
	if (args.draftId !== undefined) return out(args.draftId);
	const mail = {
		subject: args.subject ?? "",
		body: { contentType: "text", content: args.body ?? "" },
		toRecipients: to(args.to),
		ccRecipients: to(args.cc),
		bccRecipients: to(args.bcc),
	};
	const files = attached(args.attachments);
	if (!args.replyThreadId) {
		graph.going = true;
		await graph.post("/me/sendMail", { message: { ...mail, attachments: files }, saveToSentItems: true });
		return sent;
	}
	const { id } = await replyTo(await newestIn(args.replyThreadId, graph), graph);
	try {
		const is = await graph.patch(`/me/messages/${part(id)}`, mail);
		// Outlook fills in recipients by itself: it goes to those the person saw, or not at all.
		const same = (["toRecipients", "ccRecipients", "bccRecipients"] as const).every((name) => {
			const list = (from: unknown) => everyone(from, (one) => addressIn(one).toLowerCase()).sort();
			return JSON.stringify(list(is[name])) === JSON.stringify(list(mail[name]));
		});
		if (!same || is.subject !== mail.subject) throw no("Outlook changed the mail before it went out");
		for (const file of files) await graph.post(`/me/messages/${part(id)}/attachments`, file);
	} catch (error) {
		if (!(error instanceof ServiceError)) throw error;
		throw new ServiceError(`${error.message}. A draft of it may be in Drafts`, error.code, true);
	}
	return out(id);
}

export const MAIL: GraphTools = {
	search_messages: {
		description:
			"Finds mails, newest first. query takes Outlook's search words: from:, to:, subject:, body:, received>=2027-03-01, hasAttachments:true, and words alone. Without a query: the newest ones.",
		schema: takes({
			query: string('Such as: from:maria subject:"offer" received>=2027-03-01'),
			unread: yesNo("Only what isn't read yet. Not together with a query"),
			folderId: string("Only in this folder, from list_folders. Also inbox, sentitems, drafts, archive"),
			limit: LIMIT,
			next: NEXT,
		}),
		run: async (args, graph) => {
			const { folderId, next, query, unread } = args;
			const words = textIn(query).trim();
			if (unread && words !== "") throw no("Give either a query or unread");
			const path = folderId === undefined ? "/me/messages" : `/me/mailFolders/${part(folderId)}/messages`;
			const order = { $orderby: "receivedDateTime desc" };
			const which =
				words !== ""
					? { $search: `"${words.replace(/[\\"]/g, "\\$&")}"` }
					: unread
						? { ...order, $filter: "receivedDateTime ge 1900-01-01T00:00:00Z and isRead eq false" }
						: order;
			const found = await graph.page(path, { $select: LISTED, $top: limitOf(args), ...which }, next);
			return answer({ messages: listIn(found).map((one) => mailOf(one)), ...nextOf(path, found) });
		},
	},
	get_message: {
		description: "One mail with its whole text and the names of what is attached.",
		schema: takes({ messageId: MESSAGE }, "messageId"),
		run: async ({ messageId }, graph) => {
			const [message, files] = await Promise.all([
				graph.get(`/me/messages/${part(messageId)}`, { $select: `${LISTED},body,replyTo` }, AS_TEXT),
				attachmentsOf(messageId, graph),
			]);
			return answer(
				mailOf(message, {
					preview: undefined,
					replyTo: everyone(message.replyTo, personIn),
					text: bodyIn(message.body),
					attachments: files.map(({ contentType, id, name, size }) => tidy({ id, name, type: contentType, size })),
				}),
			);
		},
	},
	get_conversation: {
		description: "All mails of a conversation, oldest first, each with what is new in it.",
		schema: takes({ conversationId: string("The conversationId of one of its mails"), next: NEXT }, "conversationId"),
		run: async ({ conversationId, next }, graph) => {
			const path = "/me/messages";
			const query = {
				$filter: `conversationId eq ${quoted(conversationId)}`,
				$select: `${LISTED},uniqueBody`,
				$top: 50,
			};
			const found = await graph.page(path, query, next, AS_TEXT);
			const messages = listIn(found)
				.sort((a, b) => textIn(a.receivedDateTime).localeCompare(textIn(b.receivedDateTime)))
				.map((one) => {
					const text = bodyIn(one.uniqueBody);
					return mailOf(one, text === "" ? {} : { text, preview: undefined });
				});
			return answer({ messages, ...nextOf(path, found) });
		},
	},
	read_attachment: {
		description:
			"The text of an attached Word, Excel, PowerPoint or text file, or a picture to look at. PDF files can't be read yet.",
		schema: takes(
			{
				messageId: MESSAGE,
				attachmentId: string("From get_message"),
				from: {
					type: "integer",
					minimum: 0,
					description: "To go on in a long text: the goesOnAt of the answer before",
				},
			},
			"messageId",
			"attachmentId",
		),
		run: async ({ attachmentId, from, messageId }, graph) => {
			const path = `/me/messages/${part(messageId)}/attachments/${part(attachmentId)}`;
			const about = await graph.get(path, { $select: "name,contentType,size" });
			const given = { name: textIn(about.name), type: textIn(about.contentType) };
			mustBeReadable(given);
			if (Number(about.size) > MOST_BYTES) throw no("This attachment is too large for Pi");
			const { contentBytes } = await graph.get(path);
			// A mail or an event can be attached too, or a link to a file elsewhere.
			if (typeof contentBytes !== "string") throw no("What is attached isn't a file Pi can read");
			return contentOf(given, Buffer.from(contentBytes, "base64"), Number(from ?? 0));
		},
	},
	list_folders: {
		description: "The mailbox's folders, or those in one of them.",
		schema: takes({ folderId: string("Left out: the top ones"), next: NEXT }),
		run: async ({ folderId, next }, graph) => {
			const path = folderId === undefined ? "/me/mailFolders" : `/me/mailFolders/${part(folderId)}/childFolders`;
			const query = { $select: "id,displayName,childFolderCount,unreadItemCount,totalItemCount", $top: 100 };
			const found = await graph.page(path, query, next);
			const folders = listIn(found).map(({ childFolderCount, displayName, id, totalItemCount, unreadItemCount }) =>
				tidy({
					id,
					name: displayName,
					folders: childFolderCount || undefined,
					unread: unreadItemCount,
					mails: totalItemCount,
				}),
			);
			return answer({ folders, ...nextOf(path, found) });
		},
	},
	list_drafts: {
		description: "The drafts in the mailbox.",
		schema: takes({ limit: LIMIT, next: NEXT }),
		run: async (args, graph) => {
			const path = "/me/mailFolders/drafts/messages";
			const found = await graph.page(path, { $select: LISTED, $top: limitOf(args) }, args.next);
			const drafts = listIn(found).map(({ id, ...one }) => ({ draftId: id, ...mailOf(one) }));
			return answer({ drafts, ...nextOf(path, found) });
		},
	},
	get_draft: {
		description: "One draft as it is now.",
		schema: takes({ draftId: string("From list_drafts or create_draft") }, "draftId"),
		run: async ({ draftId }, graph) => {
			const [draft, files] = await Promise.all([
				graph.get(`/me/messages/${part(draftId)}`, {
					$select:
						"id,changeKey,isDraft,subject,from,toRecipients,ccRecipients,bccRecipients,body,conversationIndex,webLink",
				}),
				attachmentsOf(draftId, graph),
			]);
			if (draft.isDraft !== true) throw no("This is no draft");
			const { body, changeKey, conversationIndex, id, subject, webLink } = draft;
			return answer({
				draftId: id,
				version: changeKey,
				subject: textIn(subject),
				from: addressIn(draft.from),
				to: everyone(draft.toRecipients, addressIn),
				cc: everyone(draft.ccRecipients, addressIn),
				bcc: everyone(draft.bccRecipients, addressIn),
				isHtml: isRecord(body) && textIn(body.contentType).toLowerCase() === "html",
				body: isRecord(body) ? textIn(body.content) : "",
				attachments: files.map(({ name }) => textIn(name)),
				// The first mail of a conversation has 22 bytes there, each answer five more.
				reply: Buffer.from(textIn(conversationIndex), "base64").byteLength > 22,
				link: textIn(webLink),
			});
		},
	},
	create_draft: {
		description:
			"Writes a draft into Outlook's Drafts and sends nothing. To answer a mail, give replyToMessageId: then the recipients, the subject and the old text are there by themselves.",
		schema: takes(
			{
				to: strings(ADDRESSES),
				cc: strings(ADDRESSES),
				bcc: strings(ADDRESSES),
				subject: string("Left out in an answer: the conversation's"),
				body: string("The text, plain: no Markdown, no HTML"),
				replyToMessageId: string("The mail it answers"),
				replyToAll: yesNo("Whether it answers everyone who got that mail"),
			},
			"body",
		),
		run: async (args, graph) => {
			const { bcc, body, cc, replyToAll, replyToMessageId, subject } = args;
			const given = {
				...(subject === undefined ? {} : { subject }),
				...(args.to === undefined ? {} : { toRecipients: to(args.to) }),
				...(cc === undefined ? {} : { ccRecipients: to(cc) }),
				...(bcc === undefined ? {} : { bccRecipients: to(bcc) }),
			};
			let draft: Json;
			if (replyToMessageId === undefined)
				draft = await graph.post("/me/messages", { ...given, body: { contentType: "text", content: body } });
			else {
				const { body: old, id } = await replyTo(replyToMessageId, graph, replyToAll === true);
				const before = isRecord(old) ? textIn(old.content) : "";
				const mine = `<div>${escaped(textIn(body))}</div>`;
				const [start = ""] = /^[\s\S]*?<body\b[^>]*>/i.exec(before) ?? [];
				const isHtml = isRecord(old) && textIn(old.contentType).toLowerCase() === "html";
				draft = await graph.patch(`/me/messages/${part(id)}`, {
					...given,
					body: isHtml
						? { contentType: "html", content: `${start}${mine}<br>${before.slice(start.length)}` }
						: { contentType: "text", content: `${body}\n\n${before}` },
				});
			}
			return answer(
				tidy({
					done: "The draft is in Outlook under Drafts",
					draftId: draft.id,
					subject: draft.subject,
					to: everyone(draft.toRecipients, addressIn),
					cc: everyone(draft.ccRecipients, addressIn),
					link: draft.webLink,
				}),
			);
		},
	},
	send_message: { ...SEND_TOOL, run: send },
};

/** A draft as it is now, read for the card and once more right before it goes out. */
export async function readOutlookDraft(draftId: string, account: string, read: Read): Promise<Mail> {
	const result = await read("get_draft", { draftId });
	const draft = result?.structuredContent;
	if (!isRecord(draft)) throw invalid("args", "connections: Pi can't read this draft. Nothing was sent");
	return mailOfOutlookDraft(draft, account);
}
