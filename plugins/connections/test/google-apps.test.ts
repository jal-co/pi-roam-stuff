// Google's other apps on a real server, with a fake Google: what agents can do there, and that every change waits for a
// person who sees what it is about.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	BACKGROUND_CONTEXT as context,
	Request,
	type RequestId,
	RequestInbox,
	until,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	owner as machineOwner,
	type PagePerson,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import type { Line } from "../activity.ts";
import { type ConnectionsId, ConnectionsKind } from "../contract.ts";
import { ownCard, toolWords } from "../own-cards.ts";
import type { ConsentInput } from "../requests.ts";
import { offWhenShared, type Rule, rulesFor, START_RULES } from "../rules.ts";
import { changeCard } from "../server/change-card.ts";
import { type BuiltInId, kindOf, kindsOf, SERVICE_IDS, SERVICES } from "../services.ts";
import { connecting } from "./connect.ts";
import { FakeGoogle, text } from "./fake-google.ts";
import { sessions } from "./session.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const PRIMITIVES = fileURLToPath(new URL("../../primitives/", import.meta.url));
const OLDER = new Set<string>(["gmail", "drive"]);
const NEW = SERVICE_IDS.filter((service) => SERVICES[service].provider === "google" && !OLDER.has(service));
const json = (value: unknown) => text(JSON.stringify(value));

describe("what agents may do in the services", () => {
	it("starts with reading, asks before each change, and never deletes", () => {
		for (const service of SERVICE_IDS) {
			const start = START_RULES[service]!;
			for (const kind of kindsOf(service)) assert.ok(start[kind], `${service} ${kind}`);
			assert.equal(start.read, "allow");
			for (const tool of Object.keys(SERVICES[service].tools))
				assert.doesNotMatch(tool, /^(delete|remove|trash|share)/);
			assert.ok(SERVICES[service].url.startsWith("https://"));
		}
		assert.deepEqual(rulesFor("write"), ["ask", "never"]);
		assert.deepEqual(
			NEW.map((service) => START_RULES[service]!.write),
			["ask", "ask", "ask", "ask", "ask", undefined, "never"],
		);
		assert.equal(kindOf("calendar", "delete_event"), undefined);
		assert.equal(kindOf("chat", "send_message"), "write");
	});
	it("switches off what goes out in a person's name where they share the account", () => {
		assert.deepEqual(offWhenShared("chat", { read: "allow", write: "ask" }), { write: "never" });
		assert.deepEqual(offWhenShared("calendar", { read: "allow", write: "ask" }), {});
		assert.deepEqual(offWhenShared("gmail", { read: "allow", send: "ask" }), { send: "never" });
	});
	it("has words for every tool", () => {
		for (const service of SERVICE_IDS.filter((service) => !OLDER.has(service)))
			for (const tool of Object.keys(SERVICES[service].tools)) {
				const words = toolWords(service, tool);
				assert.ok(words?.en && words.de, `${service} ${tool}`);
				assert.deepEqual(ownCard(service, tool)?.heading, words);
			}
	});
});

describe("the card of a change", () => {
	const card = (service: BuiltInId, tool: string, args: Record<string, unknown>, answers: Record<string, unknown>) =>
		changeCard(
			service,
			tool,
			args,
			async (name) => {
				if (!(name in answers)) throw new Error("not there");
				return answers[name] as Record<string, unknown>;
			},
			context,
		);
	const facts = async (...args: Parameters<typeof card>) => (await card(...args)).facts?.map(({ en }) => en);

	it("names what the ID stands for", async () => {
		assert.deepEqual(
			await facts("docs", "update_doc", { documentId: "d" }, { read_doc: json({ content: { title: "Offer" } }) }),
			["Document: Offer"],
		);
		assert.deepEqual(
			await facts(
				"sheets",
				"copy_sheet_to_another_spreadsheet",
				{ spreadsheetId: "a", destinationSpreadsheetId: "b" },
				{ get_spreadsheet: { structuredContent: { content: { properties: { title: "Budget" } } } } },
			),
			["Spreadsheet: Budget", "Goes to: Budget"],
		);
		const members = ["Ada", "Ben", "Cleo", "Dan", "Eve", "Fay"].map((displayName) => ({ member: { displayName } }));
		assert.deepEqual(
			await facts(
				"chat",
				"send_message",
				{ conversationId: "spaces/1", messageText: "Hi" },
				{ list_memberships: json({ memberships: members }) },
			),
			["In this conversation: Ada, Ben, Cleo, Dan, Eve and others"],
		);
	});
	it("says when Google may write to guests", async () => {
		const may = "Google may email the guests about this.";
		assert.deepEqual(await facts("calendar", "create_event", { summary: "A", attendees: [{ email: "a@b.c" }] }, {}), [
			may,
		]);
		assert.equal(await facts("calendar", "create_event", { summary: "A" }, {}), undefined);
		const found = { get_event: json({ summary: "Kickoff" }) };
		assert.deepEqual(await facts("calendar", "update_event", { eventId: "e" }, found), ["Event: Kickoff", may]);
		assert.deepEqual(await facts("calendar", "update_event", { eventId: "e", notificationLevel: "NONE" }, found), [
			"Event: Kickoff",
		]);
	});
	it("comes without a name that can't be read, and shows hidden characters", async () => {
		assert.equal(await facts("tasks", "complete_task", { taskId: "t" }, {}), undefined);
		assert.deepEqual(
			await facts("tasks", "complete_task", { taskId: "t" }, { get_task: json({ title: "a\u202eb\n\nc" }) }),
			["Task: a⟨U+202E⟩b c"],
		);
		const [long] = (await facts(
			"tasks",
			"complete_task",
			{ taskId: "t" },
			{ get_task: json({ title: "x".repeat(900) }) },
		))!;
		assert.ok(long!.length < 200);
	});
});

describe("on a real server", () => {
	let google: FakeGoogle;
	let t: TestServer;
	let owner: PagePerson;
	let place: WorkspaceId;
	let thing: ConnectionsId;
	const { as, connect, edit, statusIs } = connecting(() => ({ google, owner, place, t, thing }));
	const { asked, reading, told } = sessions(() => ({ owner, place, t }));

	beforeEach(async () => {
		google = new FakeGoogle();
		google.install();
		t = await testServer({ plugins: [PRIMITIVES, ROOT, TEST_MODEL_PROVIDER] }, context);
		owner = await machineOwner(t, context);
		await t.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			place = await things.pi({}, ctx);
			const by = { kind: "person", person: owner.person } as const;
			thing = (await makeThing(things, ConnectionsKind, { workspace: place, name: "Google", input: {}, by }, ctx))
				.thing;
		}, context);
	});
	afterEach(async () => {
		try {
			await t?.close(context);
		} finally {
			google.uninstall();
		}
	});
	const setRule = async (service: BuiltInId, rule: Rule) => {
		const { account } = await statusIs(service, "connected");
		await as(owner, async (ctx) => (await edit(ctx)).setRule({ account, kind: "write", rule }, ctx));
	};
	const ended = async (outcome: Line["outcome"]) =>
		(
			await as(owner, async (ctx) =>
				until((await edit(ctx)).activity, ([line]) => line?.outcome === outcome, within("the log", ctx)),
			)
		)[0]!;
	const cardOf = (request: RequestId) =>
		as(owner, async (ctx) => {
			const { rows } = await (await ctx.get(RequestInbox, {})).actionablePage({ limit: 10 }, ctx);
			return rows.find((row) => row.request === request)!.input as unknown as ConsentInput;
		});
	const yes = async (request: RequestId) => {
		const card = await cardOf(request);
		await as(owner, async (ctx) =>
			(await ctx.get(Request, { request })).answer!({ answer: { yes: card } as never }, ctx),
		);
	};
	const changes = () => google.calls.filter(({ name }) => !/^(get|list|read|search)_/.test(name));
	const RENAME = `return await tools.mcp__google_calendar__update_event({ account: "me@example.com", eventId: "e1", summary: "New" });`;

	it("connects each with one key, asks for what it needs, and knows whose account it is", async () => {
		for (const service of NEW) {
			// Google leaves out what a private account doesn't have.
			google.grant = SERVICES[service].scopes.join(" ");
			assert.equal((await connect(service)).failure, undefined, service);
			const one = await statusIs(service, "connected");
			assert.equal(one.name, "me@example.com");
			assert.deepEqual(
				google.authorized.at(-1)!.searchParams.get("scope")!.split(" "),
				[...SERVICES[service].scopes, ...(SERVICES[service].wished ?? [])],
				service,
			);
			assert.ok(one.tools.length > 1);
			for (const { name, reads } of one.tools) assert.equal(kindOf(service, name), reads ? "read" : "write");
			assert.ok((one.pack?.skills.length ?? 0) > 0, `${service} has a skill`);
			assert.deepEqual(one.rules, START_RULES[service]);
		}
		google.grant = "https://www.googleapis.com/auth/calendar.events";
		assert.match((await connect("calendar")).failure ?? "", /unticked/);
	});

	it("shows the person which event it is, then changes it once", async () => {
		await connect("calendar");
		google.known.set("get_event", json({ summary: "Kickoff" }));
		google.answers = [text("changed")];
		const session = await reading(RENAME);
		const request = await asked();
		assert.deepEqual(changes(), [], "waits for the person");
		const { card } = await cardOf(request);
		assert.deepEqual(card?.heading, { en: "Change an event", de: "Termin ändern" });
		assert.equal(card?.facts?.[0]?.en, "Event: Kickoff");
		// Renamed by somebody else meanwhile: the yes is for what was shown.
		google.known.set("get_event", json({ summary: "Other" }));
		await yes(request);
		assert.match(await told(session), /changed/);
		assert.deepEqual(changes(), [{ name: "update_event", arguments: { eventId: "e1", summary: "New" } }]);
		const line = await ended("done");
		assert.deepEqual([line.kind, line.tool, line.rule], ["write", "update_event", "ask"]);
		await assert.rejects(setRule("calendar", "allow"), /can't be set/);
	});

	it("does nothing when the person says no, and has no tool where changing is off", async () => {
		await connect("calendar");
		const session = await reading(RENAME);
		const request = await asked();
		await as(owner, async (ctx) => (await ctx.get(Request, { request })).decline!({}, ctx));
		assert.match(await told(session), /said no/);
		await setRule("calendar", "never");
		await told(await reading(RENAME));
		assert.deepEqual(changes(), []);
	});

	it("writes in Chat only once a person switched it on", async () => {
		await connect("chat");
		const send = `return await tools.mcp__google_chat__send_message({ account: "me@example.com", conversationId: "spaces/1", messageText: "Hi" });`;
		await told(await reading(send));
		assert.deepEqual(changes(), []);
		await setRule("chat", "ask");
		google.known.set("list_memberships", json({ memberships: [{ member: { displayName: "Ada" } }] }));
		const session = await reading(send);
		const request = await asked();
		assert.equal((await cardOf(request)).card?.facts?.[0]?.en, "In this conversation: Ada");
		await yes(request);
		await told(session);
		assert.equal(changes().length, 1);
	});

	it("never makes a change twice when nobody knows how it ended", async () => {
		await connect("calendar");
		google.breaks = "line";
		const session = await reading(RENAME);
		const request = await asked();
		await yes(request);
		assert.match(await told(session), /isn't clear whether this was done/);
		await ended("unclear");

		google.breaks = "hangs";
		const second = await reading(RENAME);
		await yes(await asked(request));
		await ended("running");
		assert.equal(changes().length, 2);
		t = await t.restart(context);
		assert.match(await told(second), /isn't clear/);
		assert.equal(changes().length, 2);
	});

	it("tells a change Google refused from one that may be done", async () => {
		await connect("calendar");
		google.breaks = 400;
		const session = await reading(RENAME);
		await yes(await asked());
		assert.match(await told(session), /nothing was changed/);
		await ended("failed");
	});

	it("keeps the question over a restart", async () => {
		await connect("calendar");
		google.known.set("get_event", json({ summary: "Kickoff" }));
		const session = await reading(RENAME);
		const request = await asked();
		t = await t.restart(context);
		await yes(request);
		await told(session);
		assert.equal(changes().length, 1);
	});
});
