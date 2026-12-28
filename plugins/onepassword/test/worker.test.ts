// The tools on a real session worker, with a stand-in for `op`: a run waits for the owner, gets the value in its
// environment and never shows it.

import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	type FolderPath,
	idOf,
	type PiRoamPrincipal,
	Request,
	type RequestId,
	RequestInbox,
	type SessionId,
	sessionOf,
	ThingsList,
	until,
	uuidv7,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, AgentKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	ids,
	owner as machineOwner,
	type PagePerson,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testModelProvider,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import type { ConversationView, EntryRecord } from "@earendil-works/pi-roam/v1/web";
import { Allow, type HowLong, Page } from "../contract.ts";
import { fakeOp, VALUE } from "./fake-op.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let t: TestServer;
let folder: FolderPath;
let owner: PagePerson;
let home: WorkspaceId;

beforeEach(async () => {
	folder = ids.folder(await mkdtemp(join(tmpdir(), "onepassword-")));
	process.env.ONEPASSWORD_OP = await fakeOp(folder);
	process.env.OP_SERVICE_ACCOUNT_TOKEN = "good";
	t = await testServer({ plugins: [fileURLToPath(new URL("../../primitives/", import.meta.url)), ROOT, TEST_MODEL_PROVIDER] }, context);
	owner = await machineOwner(t, context);
	home = await asServer(async (ctx) => {
		const things = await ctx.get(Things, {});
		const by = { kind: "person", person: owner.person } as const;
		const pi = await things.pi({}, ctx);
		const { workspace } = await makeWorkspace(
			things,
			Project,
			{ workspace: pi, name: "Home", input: { folder }, by },
			ctx,
		);
		return workspace;
	});
});

afterEach(async () => {
	await t?.close(context);
	await rm(folder, { recursive: true, force: true });
});

const run = (items: string, command: string) =>
	`return await tools.jalco__onepassword__item__run({ secrets: ${items}, command: ${JSON.stringify(command)}, reason: "Deploy the shop" });`;
const DEPLOY = '[{ item: "Deploy key", env: "DEPLOY" }]';
const PRINT = "printf 'got=%s len=%s' \"$DEPLOY\" \"${#DEPLOY}\"";

const allowed = (request: RequestId, how: HowLong) =>
	as(owner, async (ctx) => {
		const held = await ctx.get(Allow, {});
		try {
			await held.allow({ request, how }, ctx);
		} finally {
			held.release();
		}
	});

it("waits for a yes, runs with the value and hides it, and asks again after one use", async () => {
	const session = await sessionCalling([run(DEPLOY, PRINT), run(DEPLOY, PRINT)]);
	const sending = send(session);
	const first = await asked();
	await allowed(first, "once");
	const second = await asked(first);
	await as(owner, async (ctx) => {
		const held = await ctx.get(Request, { request: second });
		try {
			assert.ok(!JSON.stringify(await withTicks(held, "view")!.read({}, ctx)).includes(VALUE));
			await held.decline!({}, ctx);
		} finally {
			held.release();
		}
	});
	const results = toolResults(await sending);
	assert.ok(results[0]!.includes(`got=•••••• len=${VALUE.length}`), results[0]);
	assert.match(results[1]!, /person said not to use/);
	assert.ok(!results.join().includes(VALUE));
});

it("asks once for a chat, and searches without a value", async () => {
	const search = 'return await tools.jalco__onepassword__item__search({ query: "mail" });';
	const session = await sessionCalling([run(DEPLOY, PRINT), run(DEPLOY, "test -n \"$DEPLOY\" && echo there"), search, run('[{ item: "Mail", env: "M" }]', "true")]);
	const sending = send(session);
	await allowed(await asked(), "chat");
	const results = toolResults(await sending);
	assert.ok(results[1]!.includes("there"), results[1]);
	assert.ok(results[2]!.includes("itemdoubleone") && results[2]!.includes("itemdoubletwo") && !results[2]!.includes("mail-one"), results[2]);
	assert.match(results[3]!, /2 items are called/);
});

it("refuses op in a command until the owner says otherwise", async () => {
	const bash = 'return await tools.bash({ command: "op read op://a/b/c || echo ran" });';
	const refused = toolResults(await send(await sessionCalling([bash])));
	assert.match(refused[0]!, /wants to be asked/);
	await as(owner, async (ctx) => {
		const page = await ctx.get(Page, {});
		try {
			assert.equal((await page.setAskFirst({ on: false }, ctx)).askFirst, false);
		} finally {
			page.release();
		}
	});
	assert.match(toolResults(await send(await sessionCalling([bash])))[0]!, /ran/);
});

/** A session in Home whose model calls codemode with each script and then answers "Done.". */
async function sessionCalling(codes: readonly string[]): Promise<SessionId> {
	const provider = await testModelProvider(
		t,
		{
			workspace: home,
			by: owner,
			script: [...codes.map((code) => callAnswer("codemode", { code })), "Done."],
		},
		context,
	);
	const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
	return asServer(async (ctx) => {
		const things = await ctx.get(Things, {});
		const by = { kind: "person", person: owner.person } as const;
		const made = await makeWorkspace(
			things,
			SessionWorkspace,
			{ workspace: home, name: "Deploy", input: { model }, by },
			ctx,
		);
		return sessionOf(made.workspace);
	});
}

/** Sends the owner's input to `session` and waits for the agent's answer. */
async function send(session: SessionId): Promise<ConversationView> {
	await as(owner, async (ctx) => {
		const feed = await mainOf(session, ctx);
		await withTicks(feed, "send")!.submit({ parts: ["Go."], whenBusy: "steer", requestId: uuidv7() }, ctx);
	});
	return as(owner, async (ctx) => {
		const read = withTicks(await mainOf(session, ctx), "read")!;
		return (await until(
			read.view,
			(view) => answered(view as ConversationView | null),
			within("the answer", ctx),
		)) as ConversationView;
	});
}

/** `session`'s main conversation, as the caller of `ctx` holds it. */
async function mainOf(session: SessionId, ctx: Ctx<PiRoamPrincipal>) {
	const things = await ctx.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
	const [row] = (await until(things.list, (list) => list.rows.length > 0, within("the agent's row", ctx))).rows;
	const agent = await ctx.get(AgentKind.contract, { workspace: session, thing: idOf(AgentKind, row!)! });
	const main = (await until(agent.main, (key) => key !== null, within("the main conversation", ctx)))!;
	return ctx.get(AgentConversation, { session, conversation: main });
}

/** The open secret request the owner may answer: waits for it in their Inbox. */
function asked(after?: RequestId): Promise<RequestId> {
	return as(owner, async (ctx) => {
		const inbox = await ctx.get(RequestInbox, {});
		const watching = await inbox.revision.watch(ctx);
		try {
			for (;;) {
				const revision = inbox.revision.value;
				const [row] = (await inbox.actionablePage({ limit: 10 }, ctx)).rows;
				if (row !== undefined && row.request !== after) return row.request;
				await until(inbox.revision, (now) => now !== revision, within("the secret request", ctx));
			}
		} finally {
			await watching.stop();
		}
	});
}

/** Whether a conversation's window holds the agent's final answer. */
function answered(view: ConversationView | null): boolean {
	return view?.entries.some((entry) => entry.kind === "pi.assistant" && textOf(entry) === "Done.") ?? false;
}

/** Tool result texts in order. */
function toolResults(view: ConversationView): string[] {
	return view.entries
		.filter((entry) => entry.kind === "pi.tool-result")
		.map((entry) => {
			const message = (entry as EntryRecord).model?.[0];
			if (message?.role !== "toolResult") return "";
			return message.content.map((part) => (part.type === "text" ? part.text : "")).join("");
		});
}

/** An answer's text: its message's text parts, joined. */
function textOf(entry: EntryRecord): string | undefined {
	const message = entry.model?.[0];
	if (message?.role !== "assistant") return undefined;
	return message.content.map((part) => (part.type === "text" ? part.text : "")).join("");
}

function asServer<T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>): Promise<T> {
	return t.host.root(fn, context);
}

async function as<T>(who: PagePerson, fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>): Promise<T> {
	return (await t.client(who, context)).root(fn, context);
}
