// The log on a real server with real session workers and the test model, for the agent and for the one that reads.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { type Ctx, BACKGROUND_CONTEXT as context, type FolderPath, idOf, type PiRoamPrincipal, type SessionId, sessionOf, ThingsList, until, uuidv7, type WorkspaceId, withTicks } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, AgentKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { callAnswer, ids, owner as machineOwner, type PagePerson, person, TEST_MODEL_PROVIDER, type TestServer, testModelProvider, testServer, within } from "@earendil-works/pi-roam/v1/testing";
import { Log, type Problem } from "../contract.ts";
import { Store } from "../store.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const DAY = 86_400_000;

let t: TestServer;
let folder: FolderPath;
let owner: PagePerson;
let home: WorkspaceId;

beforeEach(async () => {
	folder = ids.folder(await mkdtemp(join(tmpdir(), "friction-")));
	process.env.FRICTION_MODEL = "faux-1";
	process.env.FRICTION_WAIT_MS = "50";
	t = await testServer({ plugins: [at("../../primitives/"), at("../"), TEST_MODEL_PROVIDER] }, context);
	owner = await machineOwner(t, context);
	home = await asServer(async (ctx) => {
		const things = await ctx.get(Things, {});
		const by = { kind: "person", person: owner.person } as const;
		return (await makeWorkspace(things, Project, { workspace: await things.pi({}, ctx), name: "Home", input: { folder }, by }, ctx)).workspace;
	});
});

afterEach(async () => {
	delete process.env.FRICTION_MODEL;
	delete process.env.FRICTION_WAIT_MS;
	await t?.close(context);
	await rm(folder, { recursive: true, force: true });
});

it("logs what fails in two chats, and not what fails in one", async () => {
	const missing = callAnswer("bash", { command: "no-such-program --now" });
	await send(await session([missing, "Done."]), "Go.");
	await new Promise((resolve) => setTimeout(resolve, 1_500));
	assert.deepEqual(await problems(), []);
	await send(await session([missing, "Done."]), "Go.");
	const [problem] = await logged((all) => all.length > 0);
	assert.deepEqual([problem?.kind, problem?.subject, problem?.times, problem?.chats, problem?.status], ["missing-command", "no-such-program", 2, 2, "open"]);
});

it("logs what a person corrects, once the small model says so, and puts the same cause together", async () => {
	const id = await session(["Done."]);
	await judges('{"found":[{"message":1,"kind":"corrected","problem":"Pushes unasked"}]}', '{"found":[{"message":1,"kind":"repeated","known":1}]}');
	await send(id, "Fix it.");
	await send(id, "I didn't ask you to push.");
	const [first] = await logged((all) => all.length > 0);
	assert.deepEqual([first?.kind, first?.subject, first?.times], ["corrected", "Pushes unasked", 1]);
	await send(id, "Again: don't push.");
	const all = await logged(([row]) => row?.times === 2);
	assert.equal(all.length, 1);
	const examples = await asLog((log, ctx) => log.examples({ id: first!.id }, ctx));
	assert.deepEqual(examples.map(({ session: of, detail }) => [of, detail]), [[id, "Again: don't push."]]);
});

it("says so when no model checks what people write", async () => {
	process.env.FRICTION_MODEL = "not-offered";
	const id = await session(["Done."]);
	await send(id, "Fix it.");
	await send(id, "No.");
	const why = await as(owner, async (ctx) => until((await ctx.get(Log, {})).unchecked, (now) => now !== null, within("the reason", ctx)));
	assert.match(why!, /not-offered/);
});

it("counts on after it is settled, and forgets a deleted chat and what is over a month old", async () => {
	const now = Date.now();
	const report = (of: string, entry: number, when: number) =>
		inStore((store, ctx) => store.report({ session: of, conversation: "1", next: entry + 1, seen: [{ kind: "blocked", subject: "Git push", detail: "", entry, at: when }] }, ctx));
	await report("a", 1, now - 40 * DAY);
	await report("a", 2, now - 2 * DAY);
	await report("a", 2, now - 2 * DAY);
	await report("b", 1, now - DAY);
	const [row] = await problems();
	assert.deepEqual([row?.times, row?.chats, row?.lastAt], [2, 2, now - DAY]);

	await asLog((log, ctx) => log.settle({ id: row!.id, status: "dismissed" }, ctx));
	await report("c", 1, Date.now() + 1_000);
	assert.deepEqual((await problems()).map(({ status, since, times }) => [status, since, times]), [["dismissed", 1, 3]]);
	await asLog((log, ctx) => log.settle({ id: row!.id, status: "open" }, ctx));

	await inStore((store, ctx) => store.forget({ session: "c" }, ctx));
	assert.deepEqual((await problems()).map(({ times, chats }) => [times, chats]), [[2, 2]]);
	await inStore((store, ctx) => store.forget({ session: "b" }, ctx));
	assert.deepEqual(await problems(), []);
});

it("is read by an owner only", async () => {
	const ann = await person(t, { name: "Ann", in: [home] }, context);
	await assert.rejects(as(ann, async (ctx) => (await ctx.get(Log, {})).settle({ id: "x", status: "open" }, ctx)));
});

/** A session whose model answers with `script`. */
async function session(script: Parameters<typeof testModelProvider>[1]["script"]): Promise<SessionId> {
	const provider = await testModelProvider(t, { workspace: home, by: owner, script }, context);
	const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
	return asServer(async (ctx) => {
		const by = { kind: "person", person: owner.person } as const;
		return sessionOf((await makeWorkspace(await ctx.get(Things, {}), SessionWorkspace, { workspace: home, name: "Errands", input: { model }, by }, ctx)).workspace);
	});
}

/** The model that reads what people write: the last one made is asked first. */
const judges = (...script: string[]) => testModelProvider(t, { workspace: home, by: owner, script, name: "Judge" }, context);

/** Sends the owner's words and waits for the agent's answer to them. */
async function send(id: SessionId, text: string): Promise<void> {
	await as(owner, async (ctx) => {
		const things = await ctx.get(ThingsList, { workspace: id, kind: AgentKind.name, from: "" });
		const [row] = (await until(things.list, (list) => list.rows.length > 0, within("the agent's row", ctx))).rows;
		const agent = await ctx.get(AgentKind.contract, { workspace: id, thing: idOf(AgentKind, row!)! });
		const main = (await until(agent.main, (key) => key !== null, within("the main conversation", ctx)))!;
		const feed = await ctx.get(AgentConversation, { session: id, conversation: main });
		const answers = (view: unknown) => ((view as { entries: { kind: string; model?: { stopReason?: string }[] }[] } | null)?.entries ?? []).filter((entry) => entry.kind === "pi.assistant" && entry.model?.[0]?.stopReason === "stop").length;
		const read = withTicks(feed, "read")!;
		const before = answers(await until(read.view, (view) => view !== null, within("the conversation", ctx)));
		await withTicks(feed, "send")!.submit({ parts: [text], whenBusy: "steer", requestId: uuidv7() }, ctx);
		await until(read.view, (view) => answers(view) > before, within("the answer", ctx));
	});
}

const logged = (done: (all: readonly Problem[]) => boolean) => as(owner, async (ctx) => until((await ctx.get(Log, {})).problems, done, within("the problem", ctx)));
const problems = () => logged(() => true);
const logOf = (ctx: Ctx<PiRoamPrincipal>) => ctx.get(Log, {});
const storeOf = (ctx: Ctx<PiRoamPrincipal>) => ctx.get(Store, {});
const asLog = <T>(fn: (log: Awaited<ReturnType<typeof logOf>>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => as(owner, async (ctx) => fn(await logOf(ctx), ctx));
const inStore = <T>(fn: (store: Awaited<ReturnType<typeof storeOf>>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => asServer(async (ctx) => fn(await storeOf(ctx), ctx));

function asServer<T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>): Promise<T> {
	return t.host.root(fn, context);
}

async function as<T>(who: PagePerson, fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>): Promise<T> {
	return (await t.client(who, context)).root(fn, context);
}
