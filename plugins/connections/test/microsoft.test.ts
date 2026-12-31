// Microsoft's services on a real server, with a fake Microsoft: signing in with an app that has no secret, a sign-in
// that is replaced each time it is renewed, and mails and events that wait for a person.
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
import type { ConsentInput } from "../requests.ts";
import { type Rule, START_RULES } from "../rules.ts";
import { type BuiltInId, SERVICES } from "../services.ts";
import { connecting } from "./connect.ts";
import { ADDRESS, APP, FakeMicrosoft, mail, person } from "./fake-microsoft.ts";
import { sessions } from "./session.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const PRIMITIVES = fileURLToPath(new URL("../../primitives/", import.meta.url));
const ALL = ["outlook", "outlook-calendar", "onedrive", "entra"] as const;

let ms: FakeMicrosoft;
let t: TestServer;
let owner: PagePerson;
let place: WorkspaceId;
let thing: ConnectionsId;
const { as, connect, edit, statusIs } = connecting(() => ({ google: ms, owner, place, t, thing }));
const { asked, reading, told } = sessions(() => ({ owner, place, t }));

beforeEach(async () => {
	ms = new FakeMicrosoft();
	ms.install();
	t = await testServer({ plugins: [PRIMITIVES, ROOT, TEST_MODEL_PROVIDER] }, context);
	owner = await machineOwner(t, context);
	await t.host.root(async (ctx) => {
		const things = await ctx.get(Things, {});
		place = await things.pi({}, ctx);
		const by = { kind: "person", person: owner.person } as const;
		thing = (await makeThing(things, ConnectionsKind, { workspace: place, name: "All", input: {}, by }, ctx)).thing;
	}, context);
});
afterEach(async () => {
	try {
		await t?.close(context);
	} finally {
		ms.uninstall();
	}
});

const setRule = async (service: BuiltInId, kind: "write" | "send", rule: Rule) => {
	const { account } = await statusIs(service, "connected");
	await as(owner, async (ctx) => (await edit(ctx)).setRule({ account, kind, rule }, ctx));
};
const ended = (outcome: Line["outcome"]) =>
	as(owner, async (ctx) =>
		until((await edit(ctx)).activity, ([line]) => line?.outcome === outcome, within("the log", ctx)),
	);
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
const uses = (service: string, tool: string, args: object = {}) =>
	`return await tools.mcp__microsoft_${service}__${tool}(${JSON.stringify({ account: ADDRESS, ...args })});`;

describe("signing in", () => {
	it("asks for the app's ID once, for no secret, and for each service only what it needs", async () => {
		for (const [at, service] of ALL.entries()) {
			const { asked, failure } = await connect(service);
			assert.equal(failure, undefined, service);
			assert.deepEqual(asked, at === 0 ? ["secret", "manual_code"] : ["manual_code"]);
			const page = ms.authorized.at(-1)!;
			assert.equal(page.pathname.split("/")[1], service === "entra" ? "organizations" : "common");
			assert.deepEqual(page.searchParams.get("scope")?.split(" "), [...SERVICES[service].scopes, "offline_access"]);
			const one = await statusIs(service, "connected");
			assert.equal(one.name, ADDRESS);
			assert.deepEqual(one.rules, START_RULES[service]);
			assert.deepEqual(one.tools.map(({ name }) => name).sort(), Object.keys(SERVICES[service].tools).sort());
			assert.ok((one.pack?.skills.length ?? 0) > 0, `${service} has a skill`);
		}
	});
	it("says what is wrong with an app, and with permissions left out", async () => {
		const own = (file: string) =>
			connect("outlook", undefined, undefined, "page", { own: { address: ADDRESS, file } });
		assert.match((await own("my secret value")).failure ?? "", /notAnAppId/);
		assert.equal(ms.authorized.length, 0);
		ms.problem = { error: "invalid_client", error_codes: [7000218] };
		assert.match((await connect("outlook")).failure ?? "", /wrongPlatform/);
		ms.problem = { error: "unauthorized_client", error_codes: [700016] };
		assert.match((await connect("outlook")).failure ?? "", /wrongAppId/);
		ms.problem = undefined;
		ms.grant = "User.Read offline_access";
		assert.match((await connect("outlook")).failure ?? "", /notAllowed/);
		ms.grant = undefined;
		assert.equal((await own(`  ${APP.toUpperCase()} `)).failure, undefined);
	});
	it("takes no return with another sign-in's state", async () => {
		assert.equal((await connect("outlook", undefined, "stolen")).failure, "stray");
		assert.equal(ms.tokenRequests.length, 0);
	});
	it("keeps the sign-in Microsoft gives with each renewal, also over a restart", async () => {
		ms.messages.set("m1", mail("m1"));
		await connect("outlook");
		await statusIs("outlook", "connected");
		for (let times = 0; times < 3; times++) {
			ms.expire();
			if (times === 1) t = await t.restart(context);
			assert.match(await told(await reading(uses("outlook", "search_messages"))), /ada@example\.com/);
		}
		const renewals = ms.tokenRequests.filter(({ grant_type }) => grant_type === "refresh_token");
		assert.ok(renewals.length >= 3);
		assert.equal(new Set(renewals.map((one) => one.refresh_token)).size, renewals.length, "each one once");
		assert.match(renewals[0]?.scope ?? "", /^User\.Read Mail\.ReadWrite offline_access$/);
		ms.expire();
		ms.refreshFails = true;
		await told(await reading(uses("outlook", "search_messages")));
		await statusIs("outlook", "again");
	});
});

describe("mail", () => {
	const ARGS = { to: ["a@example.com"], subject: "Offer", body: "Words" };
	const sent = () => ms.changes.filter(({ path }) => /\/(send|sendMail)$/.test(path));
	const sending = async () => {
		await connect("outlook");
		const { account } = await statusIs("outlook", "connected");
		assert.equal((await connect("outlook", undefined, undefined, "send", { account })).failure, undefined);
		assert.match(ms.authorized.at(-1)!.searchParams.get("scope") ?? "", /Mail\.Send/);
		await setRule("outlook", "send", "ask");
	};
	it("isn't sent before a person allowed it, once in general and once for each mail", async () => {
		await connect("outlook");
		await told(await reading(uses("outlook", "send_message", ARGS)));
		assert.deepEqual(sent(), []);
		await sending();
		const session = await reading(uses("outlook", "send_message", ARGS));
		const request = await asked();
		assert.deepEqual(sent(), []);
		const { mail: shown } = await cardOf(request);
		assert.deepEqual([shown?.from, shown?.to, shown?.text], [ADDRESS, ["a@example.com"], "Words"]);
		await yes(request);
		assert.match(await told(session), /The mail is sent/);
		assert.equal(sent().length, 1);
		await ended("done");
	});
	it("sends a draft only as the person saw it", async () => {
		const draft = (text: string) =>
			mail("d", { isDraft: true, from: person(ADDRESS), body: { contentType: "text", content: text } });
		ms.messages.set("d", draft("First"));
		await sending();
		const session = await reading(uses("outlook", "send_message", { draftId: "d" }));
		const request = await asked();
		assert.equal((await cardOf(request)).mail?.text, "First");
		ms.messages.set("d", { ...draft("Second"), changeKey: "k2" });
		await yes(request).catch(() => undefined);
		await new Promise((resolve) => setTimeout(resolve, 300));
		assert.deepEqual(sent(), []);
		void session;
	});
	it("never goes out twice when nobody knows how it ended", async () => {
		await sending();
		ms.breaks = "line";
		const session = await reading(uses("outlook", "send_message", ARGS));
		await yes(await asked());
		assert.match(await told(session), /isn't clear/);
		await ended("unclear");
		assert.equal(sent().length, 1);
	});
});

describe("events", () => {
	it("shows which event it is and that the guests hear of it, then changes it once", async () => {
		ms.events.set("e1", {
			id: "e1",
			subject: "Kickoff",
			isOrganizer: true,
			start: { dateTime: "2027-03-01T09:30:00", timeZone: "Europe/Berlin" },
			end: { dateTime: "2027-03-01T10:30:00", timeZone: "Europe/Berlin" },
			attendees: [{ ...person("ada@example.com", "Ada"), type: "required" }],
		});
		await connect("outlook-calendar");
		const session = await reading(uses("outlook_calendar", "update_event", { eventId: "e1", title: "Start" }));
		const request = await asked();
		assert.deepEqual(ms.changes, []);
		const { card } = await cardOf(request);
		assert.deepEqual(card?.heading, { en: "Change an event", de: "Termin ändern" });
		assert.deepEqual(
			card?.facts?.map(({ en }) => en),
			[
				"Event: Kickoff",
				"Time: 2027-03-01 09:30 to 10:30 (Europe/Berlin)",
				"Guests: Ada <ada@example.com>",
				"Outlook writes to the guests about this at once.",
			],
		);
		await yes(request);
		assert.match(await told(session), /The event is changed/);
		assert.deepEqual(
			ms.changes.map(({ body }) => body),
			[{ subject: "Start" }],
		);
	});
	it("changes nothing where changing is off", async () => {
		await connect("outlook-calendar");
		await setRule("outlook-calendar", "write", "never");
		await told(await reading(uses("outlook_calendar", "respond_to_event", { eventId: "e1", answer: "no" })));
		assert.deepEqual(ms.changes, []);
	});
});
