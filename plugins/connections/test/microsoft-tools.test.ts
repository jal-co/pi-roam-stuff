// What each of Microsoft's tools asks Graph for and gives an agent, against a fake Microsoft and without a server.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { mailOfOutlookDraft } from "../mail.ts";
import { Unclear } from "../server/failures.ts";
import { microsoft } from "../server/microsoft.ts";
import { forOutlook, localAt, momentOf, outlookZone } from "../server/zones.ts";
import { type BuiltInId, SERVICES } from "../services.ts";
import { ADDRESS, FakeMicrosoft, mail, person } from "./fake-microsoft.ts";
import { FakeWeb } from "./fake-web.ts";
import { zip } from "./zip.ts";

type Json = Record<string, unknown>;
let ms: FakeMicrosoft;
beforeEach(() => {
	ms = new FakeMicrosoft();
	ms.install();
});
afterEach(() => ms.uninstall());

/** Calls a tool as Pi does once its own rules are through, with the permissions a person granted. */
async function use(service: BuiltInId, tool: string, args: Json = {}, scopes?: readonly string[]): Promise<Json> {
	const { sendScope, scopes: own } = SERVICES[service];
	const access = ms.signedIn(...(scopes ?? [...own, ...(sendScope ? [sendScope] : [])]));
	const round = await microsoft.call(service, access, tool, args, undefined, undefined);
	assert.equal(round.kind, "complete");
	return (round as unknown as { result: { structuredContent: Json } }).result.structuredContent;
}
const last = () => ms.asked.at(-1)!;

describe("every tool", () => {
	it("is there for each name Pi lists, and refuses what it doesn't take", async () => {
		for (const service of ["outlook", "outlook-calendar", "onedrive", "entra"] as const) {
			const tools = await microsoft.tools(service, ms.signedIn(), undefined);
			assert.deepEqual(tools.map(({ name }) => name).sort(), Object.keys(SERVICES[service].tools).sort());
			for (const { description, inputSchema, name } of tools) {
				assert.ok(description.length > 10, name);
				assert.equal(inputSchema.additionalProperties, false, name);
			}
		}
		ms.asked.length = 0;
		await assert.rejects(use("outlook", "get_message", { messageId: "m", $expand: "x" }), /no field "\$expand"/);
		await assert.rejects(use("outlook", "get_message"), /"messageId" is missing/);
		await assert.rejects(use("outlook", "search_messages", { limit: 500 }), /"limit" is wrong/);
		await assert.rejects(use("outlook", "constructor"), /no such tool/);
		await assert.rejects(use("outlook", "get_message", { messageId: ".." }), /empty/);
		assert.deepEqual(ms.asked, []);
	});
	it("can't be led to another path by an ID", async () => {
		await assert.rejects(use("outlook", "get_message", { messageId: "x/../../users" }));
		assert.ok(
			ms.asked.every(({ path }) => path.startsWith("/me/messages/x/../../users")),
			"one name, escaped",
		);
	});
	it("goes on only in the list it came from", async () => {
		const more = "https://graph.microsoft.com/v1.0/me/messages?$skip=20";
		ms.known.set("/me/messages", ({ query }) =>
			query.$skip === "20" ? { value: [mail("m2")] } : { value: [mail("m1")], "@odata.nextLink": more },
		);
		const { next } = await use("outlook", "search_messages");
		const { messages } = await use("outlook", "search_messages", { next });
		assert.equal((messages as Json[])[0]?.id, "m2");
		await assert.rejects(use("outlook", "list_drafts", { next }), /another list/);
		const own = Buffer.from("https://graph.microsoft.com/v1.0/users").toString("base64url");
		for (const made of [own, `${own}.${String(next).split(".")[1]}`])
			await assert.rejects(use("outlook", "search_messages", { next: made }), /another list/);
	});
});

describe("Outlook's mail", () => {
	it("searches with Outlook's words and gives what tells mails apart", async () => {
		ms.messages.set("m1", mail("m1", { isRead: false }));
		const { messages } = await use("outlook", "search_messages", { query: 'from:ada subject:"offer"', limit: 5 });
		assert.equal(last().query.$search, '"from:ada subject:\\"offer\\""');
		assert.equal(last().query.$top, "5");
		assert.equal(last().query.$orderby, undefined, "Graph sorts a search by itself");
		assert.deepEqual((messages as Json[])[0], {
			id: "m1",
			conversationId: "c1",
			subject: "Offer",
			from: "Ada <ada@example.com>",
			to: [ADDRESS],
			received: "2027-03-01T09:00:00Z",
			unread: true,
			preview: "Hello",
			link: "https://outlook.office.com/m1",
		});
		await use("outlook", "search_messages", { unread: true });
		assert.match(last().query.$filter ?? "", /^receivedDateTime .* and isRead eq false$/);
		await assert.rejects(use("outlook", "search_messages", { unread: true, query: "x" }), /either/);
	});
	it("reads a conversation in its order, and what is attached", async () => {
		ms.messages.set("m2", mail("m2", { receivedDateTime: "2027-03-02T09:00:00Z" }));
		ms.messages.set("m1", mail("m1"));
		const { messages } = await use("outlook", "get_conversation", { conversationId: "c1" });
		assert.deepEqual(
			(messages as Json[]).map(({ id }) => id),
			["m1", "m2"],
		);
		assert.equal((messages as Json[])[0]?.text, "Hello");
		assert.match(last().headers.get("prefer") ?? "", /body-content-type="text"/);

		const word = zip({ "word/document.xml": "<w:p><w:r><w:t>Terms</w:t></w:r></w:p>" });
		ms.files.set("m1", [
			{ id: "f1", name: "terms.docx", contentType: "x", size: 10, contentBytes: word.toString("base64") },
			{ id: "f2", name: "offer.pdf", contentType: "application/pdf", size: 10 },
		]);
		const whole = await use("outlook", "get_message", { messageId: "m1" });
		assert.equal(whole.text, "Hello, all of it");
		assert.equal((whole.attachments as Json[]).length, 2);
		assert.equal((await use("outlook", "read_attachment", { messageId: "m1", attachmentId: "f1" })).text, "Terms");
		await assert.rejects(use("outlook", "read_attachment", { messageId: "m1", attachmentId: "f2" }), /PDF/);
	});
	it("writes a draft, also as an answer that keeps the old text and runs nothing in the new one", async () => {
		const made = await use("outlook", "create_draft", { to: ["a@example.com"], subject: "Hi", body: "Words" });
		assert.deepEqual(last().body.body, { contentType: "text", content: "Words" });
		assert.equal(made.draftId, "d1");
		ms.messages.set("m1", mail("m1", { ccRecipients: [person("ben@example.com")] }));
		const reply = await use("outlook", "create_draft", {
			body: "Yes <b>\nA & B",
			replyToMessageId: "m1",
			replyToAll: true,
		});
		assert.deepEqual([reply.to, reply.cc, reply.subject], [["ada@example.com"], ["ben@example.com"], "RE: Offer"]);
		const { content } = last().body.body as { content: string };
		assert.match(content, /<body><div>Yes &#60;b&#62;<br>A &#38; B<\/div><br><hr>Hello/);
		assert.ok(ms.asked.every(({ path }) => !/send/i.test(path)));
		await assert.rejects(use("outlook", "create_draft", { to: ["Ada <a@b.c>"], body: "x" }), /no plain address/);
	});
	it("sends a new mail as it was given", async () => {
		const content = Buffer.from("??>").toString("base64url");
		await use("outlook", "send_message", {
			to: ["a@example.com"],
			subject: "Hi",
			body: "Words",
			attachments: [{ filename: "a.txt", mimeType: "text/plain", content }],
		});
		assert.equal(last().path, "/me/sendMail");
		const { message, saveToSentItems } = last().body as { message: Json; saveToSentItems: boolean };
		assert.equal(saveToSentItems, true);
		assert.deepEqual(message.toRecipients, [{ emailAddress: { address: "a@example.com" } }]);
		assert.equal((message.attachments as Json[])[0]?.contentBytes, "Pz8+");
	});
	it("answers in a conversation to those the person saw, or not at all", async () => {
		ms.messages.set("m1", mail("m1"));
		ms.messages.set("m2", mail("m2", { receivedDateTime: "2027-03-05T09:00:00Z" }));
		const args = { replyThreadId: "c1", to: ["ben@example.com"], subject: "Offer", body: "Yes" };
		await use("outlook", "send_message", args);
		assert.ok(
			ms.asked.some(({ path }) => path === "/me/messages/m2/createReply"),
			"the newest one",
		);
		const patched = ms.asked.find(({ method }) => method === "PATCH")!;
		assert.deepEqual(patched.body.toRecipients, [{ emailAddress: { address: "ben@example.com" } }]);
		assert.match(last().path, /\/send$/);

		ms.asked.length = 0;
		ms.known.set("/me/messages/r3", { toRecipients: [person("eve@example.com")], subject: "Offer" });
		await assert.rejects(use("outlook", "send_message", args), /changed the mail before it went out/);
		assert.ok(ms.asked.every(({ path }) => !path.endsWith("/send")));
	});
	it("tells a mail that may be out from one that surely isn't", async () => {
		const args = { to: ["a@example.com"], subject: "", body: "x" };
		ms.breaks = "line";
		await assert.rejects(use("outlook", "send_message", args), Unclear);
		ms.breaks = 503;
		await assert.rejects(use("outlook", "send_message", args), Unclear);
		ms.breaks = 400;
		await assert.rejects(use("outlook", "send_message", args), /It isn't possible/);
		await assert.rejects(use("outlook", "send_message", args, ["Mail.ReadWrite"]), /denied/);
	});
	it("shows a draft whole for the card, and knows when it changed", async () => {
		const html = (inner: string) => ({
			contentType: "html",
			content: `<html><head>\r\n<meta http-equiv="Content-Type" content="text/html; charset=utf-8"></head><body>${inner}</body></html>`,
		});
		ms.messages.set(
			"d",
			mail("d", { isDraft: true, from: person(ADDRESS), body: html("<div>Hi</div><div>Bye</div>") }),
		);
		ms.files.set("d", [{ id: "f", name: "a.txt" }]);
		const read = async () => mailOfOutlookDraft(await use("outlook", "get_draft", { draftId: "d" }), ADDRESS);
		const shown = await read();
		assert.deepEqual([shown.text, shown.attachments, shown.reply, shown.from], ["Hi\nBye", ["a.txt"], true, ADDRESS]);
		ms.messages.set("d", { ...ms.messages.get("d"), changeKey: "k2" });
		assert.notEqual((await read()).draft, shown.draft);
		ms.messages.set("d", { ...ms.messages.get("d"), body: html('<img src="https://x/y.png">') });
		await assert.rejects(read(), /can't show the person\. They can send it in Outlook/);
		ms.messages.set("m1", mail("m1"));
		await assert.rejects(use("outlook", "get_draft", { draftId: "m1" }), /no draft/);
	});
});

describe("Outlook's calendar", () => {
	const at = (dateTime: string, timeZone = "Europe/Berlin") => ({ dateTime, timeZone });
	const event = (more: Json = {}): Json => ({
		id: "e",
		subject: "Kickoff",
		isOrganizer: true,
		type: "singleInstance",
		start: at("2027-03-01T09:30:00.0000000"),
		end: at("2027-03-01T10:30:00.0000000"),
		attendees: [{ ...person("ada@example.com", "Ada"), type: "required", status: { response: "accepted" } }],
		...more,
	});
	it("asks for the time the person means, in a zone Outlook knows", async () => {
		ms.events.set("e", event());
		const { events } = await use("outlook-calendar", "list_events", {
			start: "2027-03-01T00:00",
			end: "2027-04-01T00:00",
			timeZone: "Europe/Vienna",
		});
		assert.equal(last().query.startDateTime, "2027-02-28T23:00:00.000Z");
		assert.equal(last().query.endDateTime, "2027-03-31T22:00:00.000Z", "summer time by then");
		assert.match(last().headers.get("prefer") ?? "", /timezone="Europe\/(Berlin|Budapest|Paris|Warsaw)"/);
		const [one] = events as Json[];
		assert.deepEqual([one?.start, one?.when], ["2027-03-01T09:30", "2027-03-01 09:30 to 10:30 (Europe/Berlin)"]);
		assert.deepEqual(one?.guests, [{ who: "Ada <ada@example.com>", answer: "accepted" }]);
		await assert.rejects(
			use("outlook-calendar", "list_events", { start: "tomorrow", end: "2027-04-01", timeZone: "Europe/Vienna" }),
			/"tomorrow" is no time/,
		);
	});
	it("enters an event with its guests, and a whole day without a time", async () => {
		await use("outlook-calendar", "create_event", {
			title: "Kickoff",
			start: "2027-03-01T09:30",
			end: "2027-03-01T10:30",
			timeZone: "Europe/Berlin",
			guests: ["ada@example.com"],
			optionalGuests: ["ben@example.com"],
			onlineMeeting: true,
		});
		const { body } = last();
		assert.deepEqual(body.start, at("2027-03-01T09:30:00"));
		assert.deepEqual(
			(body.attendees as Json[]).map(({ type }) => type),
			["required", "optional"],
		);
		assert.equal(body.onlineMeetingProvider, "teamsForBusiness");
		const day = { title: "Trip", start: "2027-03-01", end: "2027-03-03", timeZone: "Europe/Vienna" };
		await use("outlook-calendar", "create_event", day);
		assert.equal(last().body.isAllDay, true);
		assert.equal((last().body.start as Json).dateTime, "2027-03-01T00:00:00");
		const before = ms.changes.length;
		await assert.rejects(use("outlook-calendar", "create_event", { ...day, end: "2027-03-01" }), /ends before/);
		await assert.rejects(use("outlook-calendar", "create_event", { ...day, end: "2027-03-02T10:00" }), /time of day/);
		await assert.rejects(use("outlook-calendar", "create_event", { ...day, timeZone: "Mars" }), /no time zone/);
		assert.equal(ms.changes.length, before);
	});
	it("changes only what was said, and keeps the other guests", async () => {
		ms.events.set("e", event());
		await use("outlook-calendar", "update_event", {
			eventId: "e",
			addGuests: ["ben@example.com", "ADA@example.com"],
		});
		assert.deepEqual(Object.keys(last().body), ["attendees"]);
		const who = (last().body.attendees as { emailAddress: Json }[]).map(({ emailAddress }) => emailAddress.address);
		assert.deepEqual(who, ["ada@example.com", "ben@example.com"]);
		const refuses = async (more: Json, args: Json, why: RegExp) => {
			ms.events.set("e", event(more));
			const before = ms.changes.length;
			await assert.rejects(use("outlook-calendar", "update_event", { eventId: "e", ...args }), why);
			assert.equal(ms.changes.length, before);
		};
		await refuses({ isOrganizer: false }, { title: "x" }, /Only who organizes/);
		await refuses({ isOnlineMeeting: true }, { text: "x" }, /link to its online meeting/);
		await refuses({}, { removeGuests: ["eve@example.com"] }, /isn't invited/);
		await refuses({}, { start: "2027-03-01T09:00" }, /start, end and timeZone together/);
		await refuses({}, {}, /what should change/);
		const moved = { start: "2027-03-02T09:00", end: "2027-03-02T10:00", timeZone: "Europe/Berlin" };
		await refuses({ type: "seriesMaster" }, moved, /whole series/);
	});
	it("answers an invitation, and doesn't know when the line breaks", async () => {
		ms.events.set("e", event({ isOrganizer: false }));
		const maybe = { eventId: "e", answer: "maybe", comment: "A bit late" };
		await use("outlook-calendar", "respond_to_event", maybe);
		assert.equal(last().path, "/me/events/e/tentativelyAccept");
		assert.deepEqual(last().body, { sendResponse: true, comment: "A bit late" });
		ms.breaks = "line";
		await assert.rejects(use("outlook-calendar", "respond_to_event", maybe), Unclear);
	});
	it("finds when all are free, but only when it sees all calendars", async () => {
		const span = { start: "2027-03-01T08:00", end: "2027-03-01T10:00", timeZone: "Europe/Vienna" };
		const addresses = ["ada@example.com", "ben@example.com"];
		const views = (...all: Json[]) => ms.known.set("/me/calendar/getSchedule", { value: all });
		views(
			{ scheduleId: "ada@example.com", availabilityView: "0002", scheduleItems: [] },
			{ scheduleId: "ben@example.com", availabilityView: "2000", scheduleItems: [] },
		);
		const found = await use("outlook-calendar", "check_availability", { addresses, ...span });
		assert.deepEqual(found.everyoneFree, [{ start: "2027-03-01T08:30", end: "2027-03-01T09:30" }]);
		views(
			{ scheduleId: "ada@example.com", availabilityView: "0000" },
			{ scheduleId: "ben@example.com", error: { message: "Not found" } },
		);
		const partly = await use("outlook-calendar", "check_availability", { addresses, ...span });
		assert.equal(partly.everyoneFree, undefined);
		assert.equal((partly.people as Json[])[1]?.unknown, "Not found");
	});
	it("knows when clocks change, and zones Outlook has no name for", () => {
		assert.equal(new Date(momentOf("2027-03-28T01:30", "Europe/Vienna")).toISOString(), "2027-03-28T00:30:00.000Z");
		assert.equal(new Date(momentOf("2027-03-28T03:30", "Europe/Vienna")).toISOString(), "2027-03-28T01:30:00.000Z");
		assert.equal(localAt(Date.parse("2027-07-01T10:00Z"), "Asia/Kolkata"), "2027-07-01T15:30");
		for (const zone of ["Europe/Vienna", "Europe/Zurich", "America/Toronto", "Asia/Ho_Chi_Minh", "Australia/Eucla"]) {
			const { dateTime, timeZone } = forOutlook("2027-07-01T10:00", zone);
			assert.equal(timeZone, outlookZone(zone));
			assert.equal(momentOf(dateTime.slice(0, 16), timeZone), momentOf("2027-07-01T10:00", zone), zone);
		}
	});
});

describe("OneDrive", () => {
	const web = new FakeWeb();
	beforeEach(() => web.install());
	afterEach(() => web.uninstall());
	const file = (name: string, more: Json = {}): Json => ({
		id: "f1",
		name,
		size: 10,
		file: { mimeType: "text/plain" },
		parentReference: { driveId: "D", path: "/drive/root:/Clients/M%C3%BCller" },
		webUrl: "https://onedrive.live.com/f1",
		...more,
	});
	it("finds files, also those others shared, and says where they are", async () => {
		const shared = { id: "far", parentReference: { driveId: "other" }, file: { mimeType: "text/plain" } };
		ms.known.set("/me/drive/root/search(q='it''s')", {
			value: [file("a.txt"), { id: "pointer", name: "b.txt", remoteItem: shared }],
		});
		const { files } = await use("onedrive", "search_files", { query: "it's" });
		const [one, two] = files as Json[];
		assert.deepEqual([one?.in, one?.driveId, one?.link], ["/Clients/Müller", "D", "https://onedrive.live.com/f1"]);
		assert.deepEqual([two?.id, two?.driveId, two?.name], ["far", "other", "b.txt"]);
		await assert.rejects(use("onedrive", "list_folder", { driveId: "D" }), /folderId/);
	});
	it("loads a file without giving its sign-in away", async () => {
		ms.known.set("/drives/D/items/f1", file("notes.txt"));
		ms.known.set(
			"/drives/D/items/f1/content",
			() => new Response(null, { status: 302, headers: { location: "https://files.example.com/f1?sig=1" } }),
		);
		web.files.set("/f1", Buffer.from("Words in it"));
		const { text } = await use("onedrive", "read_file", { fileId: "f1", driveId: "D" });
		assert.equal(text, "Words in it");
		const [hit] = web.to("files.example.com");
		assert.equal(hit?.headers.authorization, undefined);
	});
	it("loads nothing it can't read", async () => {
		const refuses = async (more: Json, why: RegExp) => {
			ms.known.set("/me/drive/items/f1", file("offer.pdf", more));
			await assert.rejects(use("onedrive", "read_file", { fileId: "f1" }), why);
		};
		await refuses(
			{ file: { mimeType: "application/pdf" } },
			/PDF files yet\. The person can open it: https:\/\/onedrive/,
		);
		await refuses({ name: "big.txt", size: 30_000_000 }, /too large/);
		await refuses({ file: undefined, folder: {} }, /This is a folder/);
		assert.ok(ms.asked.every(({ path }) => !path.endsWith("/content")));
	});
});

describe("the directory", () => {
	const ada = { id: "a", displayName: "Ada", mail: "ada@example.com", jobTitle: "Buyer", accountEnabled: true };
	it("finds people and says who they work for", async () => {
		ms.known.set("/users", {
			value: [ada, { id: "g", displayName: "Gus", userType: "Guest", accountEnabled: false }],
		});
		const { people } = await use("entra", "search_people", { query: 'ad" OR "x' });
		assert.equal(last().headers.get("consistencylevel"), "eventual");
		assert.match(last().query.$search ?? "", /^"displayName:ad {2}OR {2}x" OR "mail:/);
		assert.deepEqual((people as Json[])[1], { id: "g", name: "Gus", guest: true, switchedOff: true });
		ms.known.set("/users/a", ada);
		ms.known.set("/users/a/manager", { id: "b", displayName: "Ben" });
		assert.deepEqual((await use("entra", "get_person", { personId: "ada@example.com" })).manager, {
			id: "b",
			name: "Ben",
		});
		ms.known.delete("/users/a/manager");
		assert.equal((await use("entra", "get_person", { personId: "a" })).manager, undefined, "nobody above");
	});
	it("tells teams from groups, and lists who is in one", async () => {
		const team = { id: "t", displayName: "Sales", groupTypes: ["Unified"], resourceProvisioningOptions: ["Team"] };
		ms.known.set("/groups", { value: [team, { id: "s", displayName: "VPN", securityEnabled: true }] });
		const { groups } = await use("entra", "search_groups", { query: "s" });
		assert.deepEqual(
			(groups as Json[]).map(({ kind }) => kind),
			["team", "security group"],
		);
		ms.known.set("/groups/t/members", {
			value: [
				{ "@odata.type": "#microsoft.graph.user", ...ada },
				{ "@odata.type": "#microsoft.graph.device", id: "pc" },
			],
		});
		const { people } = await use("entra", "list_group_members", { groupId: "t" });
		assert.equal((people as Json[]).length, 1);
	});
});
