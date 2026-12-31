// A question before a read, on a real server with a fake Google: it names the mail as the search before it did.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, Request, RequestInbox, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	owner as machineOwner,
	type PagePerson,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { type ConnectionsId, ConnectionsKind } from "../contract.ts";
import type { ConsentInput } from "../requests.ts";
import { connecting } from "./connect.ts";
import { FakeGoogle, text } from "./fake-google.ts";
import { sessions } from "./session.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const PRIMITIVES = fileURLToPath(new URL("../../primitives/", import.meta.url));
const READS = `await tools.mcp__google_gmail__search_threads({ query: "offer" });
return await tools.mcp__google_gmail__get_thread({ threadId: "t1" });`;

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

it("names the mail an earlier search in the same chat found", async () => {
	assert.equal((await connect("gmail")).failure, undefined);
	const { account } = await statusIs("gmail", "connected");
	await as(owner, async (ctx) => (await edit(ctx)).setRule({ account, kind: "read", rule: "ask" }, ctx));
	const messages = [{ id: "m1", subject: "Our offer", sender: "maria@example.com", date: "2026-12-01T10:00:00Z" }];
	google.answers = [
		{ content: [], structuredContent: { threads: [{ id: "t1", messages }] } },
		text("the whole conversation"),
	];
	const session = await reading(READS);
	const inputOf = (request: string) =>
		as(owner, async (ctx) => {
			const { rows } = await (await ctx.get(RequestInbox, {})).actionablePage({ limit: 10 }, ctx);
			return rows.find((row) => row.request === request)!.input as unknown as ConsentInput;
		});
	const allow = async (request: Awaited<ReturnType<typeof asked>>) => {
		const { host: _host, title: _title, ...yes } = await inputOf(request);
		await as(owner, async (ctx) => (await ctx.get(Request, { request })).answer!({ answer: { yes } as never }, ctx));
	};
	const search = await asked();
	assert.equal((await inputOf(search)).about, undefined, "a search names nothing");
	await allow(search);
	const read = await asked(search);
	const about = { what: "thread", title: "Our offer", from: "maria@example.com", date: "2026-12-01T10:00:00Z" };
	assert.deepEqual((await inputOf(read)).about, about);
	assert.equal(google.calls.length, 1, "nothing is read for the question");
	await allow(read);
	assert.match(await told(session), /the whole conversation/);
});
