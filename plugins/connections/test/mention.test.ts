// An account named with `@` in a message, on a real server: what the agent reads of it, and that it gives nothing.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	BACKGROUND_CONTEXT as context,
	type SessionId,
	until,
	Workspace,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { inputMentions } from "@earendil-works/pi-roam/v1/harness";
import { mentionPart } from "@earendil-works/pi-roam/v1/mentions";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	owner as machineOwner,
	type PagePerson,
	person,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import type { AccountId } from "../activity.ts";
import { type Connection, type ConnectionsId, ConnectionsKind, Mine } from "../contract.ts";
import { AccountMention, type Named } from "../mention.ts";
import { told as toldOf } from "../worker/mention.ts";
import type { Source } from "../worker/tools.ts";
import { connecting } from "./connect.ts";
import { CLIENT, FakeGoogle, text } from "./fake-google.ts";
import { sessions } from "./session.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const PRIMITIVES = fileURLToPath(new URL("../../primitives/", import.meta.url));
const FROM = (account: string) =>
	`return await tools.mcp__google_gmail__get_thread({ account: ${JSON.stringify(account)}, threadId: "t1" });`;

describe("an account named in a message", () => {
	let google: FakeGoogle;
	let t: TestServer;
	let owner: PagePerson;
	let ada: PagePerson;
	let place: WorkspaceId;
	let thing: ConnectionsId;
	const setup = () => ({ google, owner, place, t, thing });
	const { as, connect } = connecting(setup);
	const { chat, entriesOf, says, told } = sessions(setup);

	beforeEach(async () => {
		google = new FakeGoogle();
		google.install();
		t = await testServer({ plugins: [PRIMITIVES, ROOT, TEST_MODEL_PROVIDER] }, context);
		owner = await machineOwner(t, context);
		await t.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			place = await things.pi({}, ctx);
			const by = { kind: "person", person: owner.person } as const;
			thing = (await makeThing(things, ConnectionsKind, { workspace: place, name: "Shared", input: {}, by }, ctx))
				.thing;
		}, context);
		ada = await person(t, { name: "Ada", in: [place], role: "editor" }, context);
	});
	afterEach(async () => {
		try {
			await t?.close(context);
		} finally {
			google.uninstall();
		}
	});
	/** An account of `who`'s own, with the rules it starts with. */
	async function has(who: PagePerson, address: string): Promise<AccountId> {
		google.address = address;
		const on = { who, mine: true };
		assert.equal((await connect("gmail", CLIENT.secret, undefined, "page", on)).failure, undefined);
		return as(who, async (ctx) => {
			const all = await until(
				(await ctx.get(Mine, {})).connections,
				(now) => now.some((one) => one.name === address && one.status === "connected"),
				within(address, ctx),
			);
			return all.find(({ name }) => name === address)!.account;
		});
	}
	const names = (who: PagePerson, session: SessionId, subject: Named, label = subject.service) =>
		says(who, session, ["What is new in ", mentionPart(AccountMention, subject, label), "?"]);
	/** How the last message's mention went: whether the agent may read it. */
	const outcome = (who: PagePerson, session: SessionId) =>
		as(who, async (ctx) => {
			const inputs = (await entriesOf(session, ctx)).filter(({ kind }) => kind === "pi.harness.input");
			return inputMentions(inputs.at(-1)!)[0]?.outcome;
		});
	/** How long each text is that the last message gave the agent: the page gets no more of a mention than that. */
	const lengths = (who: PagePerson, session: SessionId) =>
		as(who, async (ctx) => {
			const inputs = (await entriesOf(session, ctx)).filter(({ kind }) => kind === "pi.harness.input");
			return [...JSON.stringify(inputs.at(-1)?.model).matchAll(/"chars":(\d+)/g)].map(([, count]) => Number(count));
		});

	it("tells the agent which account to use, and that one alone is read", async () => {
		await has(ada, "ada@example.com");
		const second = await has(ada, "ada@work.example");
		const session = await chat(ada, false, FROM("ada@work.example"));
		google.answers = [text("the mail")];
		await names(ada, session, { service: "Gmail", account: second }, "Gmail ada@work.example");
		assert.match(await told(session, ada), /the mail/);
		assert.equal(await outcome(ada, session), "expanded");
		const connections = await as(ada, async (ctx) => [...(await ctx.get(Mine, {})).connections.value]);
		const words = toldOf({ service: "Gmail", account: second }, [{ connections } as unknown as Source])!;
		assert.match(words, /use mcp__google_gmail__\* with account "ada@work\.example", and no other account of Gmail/);
		assert.match(words, /changes no rule/);
		assert.ok((await lengths(ada, session)).includes(words.length), "that very text reached the agent");
		assert.equal(google.calls.length, 1);
	});

	it("opens nobody's account: another person's says nothing, one's own not where others look in", async () => {
		const adas = await has(ada, "ada@example.com");
		const own = await has(owner, "owner@example.com");
		const session = await chat(owner, false, "return 1;", "return 2;", FROM("owner@example.com"));
		await names(owner, session, { service: "Gmail", account: adas });
		await told(session, owner);
		assert.equal(await outcome(owner, session), "unavailable");
		await as(owner, async (ctx) =>
			(await ctx.get(Workspace, { workspace: session })).setRole!(
				{ party: { kind: "person", person: ada.person }, role: "viewer" },
				ctx,
			),
		);
		await names(owner, session, { service: "Gmail", account: own });
		await told(session, owner, 2);
		assert.equal(await outcome(owner, session), "unavailable");
		assert.equal(google.calls.length, 0);
	});
});

describe("what a mention says", () => {
	const gmail = {
		account: "a",
		service: "gmail",
		name: "me@example.com",
		owner: "",
		standard: true,
		status: "connected",
		tools: [{ name: "get_thread", description: "", inputSchema: {}, reads: true, mark: "" }],
		rules: { read: "ask" },
		toolRules: {},
	};
	const says = (app: object, ...connections: object[]) =>
		toldOf(app as Named, [{ connections: connections as Connection[] } as unknown as Source]) ?? "nothing";

	it("follows what became of the account", () => {
		const it = { service: "Gmail", account: "a" };
		assert.match(says(it, gmail), /with account "me@example\.com"/);
		assert.match(says(it, { ...gmail, status: "again" }), /sign-in ended/);
		assert.match(says(it, { ...gmail, status: "failed" }), /can't be reached/);
		assert.match(says(it, { ...gmail, rules: { read: "never" } }), /leave agents no tool/);
		assert.equal(says(it), "nothing");
	});
});
