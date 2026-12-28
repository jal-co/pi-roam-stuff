// On a real server with real session workers and the test model: a run's end, a failure and a request each alert once, a
// chat that is looked at says so, and only the owner's pages are heard.
import assert from "node:assert/strict";
import { appendFile, cp, glob, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { connect, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type SessionId, sessionOf, until as untilValue, uuidv7, type WorkspaceId, withTicks } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, ROOT_MAIN, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { callAnswer, ids, owner as machineOwner, type PagePerson, TEST_MODEL_PROVIDER, type TestServer, testModelProvider, testServer } from "@earendil-works/pi-roam/v1/testing";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";
import { AlertsDesk } from "../contract.ts";
import type { Line } from "../helper.ts";
import { fakeHelper } from "./fake-helper.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
let t: TestServer;
let folder: string;
let reader: Socket | undefined;
let owner: PagePerson;
let pi: WorkspaceId;

beforeEach(async () => {
	folder = await realpath(await mkdtemp(join(tmpdir(), "alerts-")));
	await fakeHelper(folder);
	// No machine of this Mac's owner.
	process.env.JALCO_ALERTS_SSH = "/usr/bin/false";
	process.env.JALCO_ALERTS_IDLE_MS = "4000";
	delete process.env.JALCO_ALERTS_STOP_MS;
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER, await addressed(join(folder, "test-address"))] }, context);
	if (process.platform !== "darwin") reader = await readSocket(t.dataDir);
	owner = await machineOwner(t, context);
	pi = await t.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
});
afterEach(async () => {
	reader?.destroy();
	await t?.close(context);
	await rm(folder, { recursive: true, force: true });
});

/** A plugin that gives the Pi an address elsewhere, as remote access does. */
async function addressed(plugin: string): Promise<string> {
	await mkdir(plugin);
	const named = { name: "test.address", version: "1.0.0", title: "Address", description: "An address.", icon: "link" };
	await writeFile(join(plugin, "plugin.json"), JSON.stringify(named));
	await writeFile(join(plugin, "package.json"), JSON.stringify({ name: "test-address", version: "1.0.0", type: "module", private: true }));
	await writeFile(
		join(plugin, "server.ts"),
		`import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PublicAddresses } from "@earendil-works/pi-roam/v1/server";
export default defineFacet((_host, self) => {
	self.contribute(PublicAddresses, { kind: "relay", base: "https://relay.example/pi/org/server", joinUrl: "https://relay.example/join" });
});
`,
	);
	return plugin;
}

/** Without a Mac app to write them, the alerts come from the server's socket into the same file. */
async function readSocket(dataDir: string): Promise<Socket> {
	for (let tries = 0; tries < 100; tries++) {
		for await (const path of glob(join(dataDir, "..", "**/jalco.alerts/alerts.sock"))) {
			return connect(path).on("data", (data) => void appendFile(join(folder, "lines"), data));
		}
		await new Promise((done) => setTimeout(done, 100));
	}
	throw new Error("no socket for the alerts");
}

async function session(name: string, script: Parameters<typeof testModelProvider>[1]["script"]): Promise<SessionId> {
	const provider = await testModelProvider(t, { workspace: pi, by: owner, script }, context);
	const input = { model: { provider, model: ids.model("faux-1"), thinking: "off" as const } };
	const by = { kind: "person", person: owner.person } as const;
	return t.host.root(async (ctx) => sessionOf((await makeWorkspace(await ctx.get(Things, {}), SessionWorkspace, { workspace: pi, name, input, by }, ctx)).workspace), context);
}
async function say(to: SessionId): Promise<void> {
	const client = await t.client(owner, context);
	await client.root(async (ctx) => {
		const talk = await ctx.get(AgentConversation, { session: to, conversation: ROOT_MAIN });
		await withTicks(talk, "send")!.submit({ parts: ["go"], whenBusy: "steer", requestId: uuidv7() }, ctx);
	}, context);
}
const lines = async (): Promise<Line[]> =>
	(await readFile(join(folder, "lines"), "utf8").catch(() => "")).split("\n").filter(Boolean).map((line) => JSON.parse(line));
async function shown(count: number) {
	for (let tries = 0; tries < 150; tries++) {
		const all = (await lines()).flatMap((line) => ("show" in line ? [line.show] : []));
		if (all.length >= count) return all;
		await new Promise((done) => setTimeout(done, 100));
	}
	throw new Error(`fewer than ${count} alerts: ${JSON.stringify(await lines())}`);
}

it("alerts when a run finishes, saying whether its chat is looked at", async () => {
	const one = await session("Fix the login", ["**All** done.", "Again."]);
	await say(one);
	const [first] = await shown(1);
	assert.deepEqual(first, { id: `run:${one}`, session: one, title: "Fix the login", subtitle: "Finished", body: "All done.", looking: false, url: `https://relay.example/pi/org/server/at/w/${one}?app=pi.coding.app` });
	const client = await t.client(owner, context);
	await client.root(async (ctx) => (await ctx.get(AlertsDesk, {})).looking({ page: "p", session: one as unknown as WorkspaceId }, ctx), context);
	await say(one);
	assert.equal((await shown(2))[1]?.looking, true);
	assert.ok((await lines()).some((line) => "clear" in line && line.clear.session === one));
});

it("alerts when an agent asks, once", async () => {
	const one = await session("Name it", [callAnswer("codemode", { code: 'return JSON.stringify(await tools.pi__things__workspace__ask({ question: "Which name?", choices: ["Atlas", "Orbit"] }))' }), "Asked."]);
	await say(one);
	const asked = (await shown(2)).filter((each) => each.subtitle === "Needs you");
	assert.equal(asked.length, 1);
	assert.equal(asked[0]?.title, "Name it");
	assert.equal(asked[0]?.session, one);
	assert.match(asked[0]!.body, /Which name\?/);
});

const bash = (command: string) => callAnswer("bash", { command, timeout: 60 });
const idleAlerts = async () => (await lines()).flatMap((line) => ("show" in line && line.show.subtitle === "Idle command" ? [line.show] : []));

it("alerts once for an idle command, which runs on, and tells the agent once it ends", async () => {
	const one = await session("Run the tests", [bash("echo started; sleep 12; echo > ended.txt; echo finished"), "Done."]);
	await say(one);
	const [first] = await shown(1);
	assert.equal(first?.subtitle, "Idle command");
	assert.match(first!.body, /^Nothing for 4 seconds: echo started; sleep 12/);
	assert.equal((await shown(2))[1]?.subtitle, "Finished");
	assert.equal((await idleAlerts()).length, 1);
	assert.match(await toolResult(one), /finished[\s\S]*idle for over 4 seconds/);
});

it("stops commands that stay idle, also side by side, and their agent goes on", async () => {
	process.env.JALCO_ALERTS_STOP_MS = "7000";
	reader?.destroy();
	await t.close(context);
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER] }, context);
	if (process.platform !== "darwin") reader = await readSocket(t.dataDir);
	owner = await machineOwner(t, context);
	pi = await t.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
	const code = `const run = (command) => tools.bash({ command, timeout: 60 }).then((ran) => ran.exitCode, String);
return JSON.stringify(await Promise.all([run("(trap '' TERM; sleep 50; echo > late.txt) & sleep 51; echo > next.txt"), run("sleep 52; echo > other.txt")]))`;
	const started = Date.now();
	for (const call of [bash("echo started; sleep 53; echo NOT STOPPED"), callAnswer("codemode", { code })]) {
		const before = (await finished()).length;
		const one = await session("Hung", [call, "Going on."]);
		await say(one);
		await until(async () => (await finished()).length > before);
		const told = await toolResult(one);
		assert.doesNotMatch(told, /NOT STOPPED|timed out/);
		if (call.includes("started")) assert.match(told, /started[\s\S]*was stopped: for 7 seconds/);
	}
	assert.ok(Date.now() - started < 45_000);
});

it("keeps an eye on a command that runs while the plugin is reloaded", async () => {
	reader?.destroy();
	await t.close(context);
	t = await testServer({ plugins: [TEST_MODEL_PROVIDER] }, context);
	const plugin = join(t.userRoot, "alerts");
	await cp(ROOT, plugin, { recursive: true, filter: (path) => !/\/(node_modules|test)$/.test(path) });
	await t.apply(context);
	if (process.platform !== "darwin") reader = await readSocket(t.dataDir);
	owner = await machineOwner(t, context);
	pi = await t.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
	const one = await session("Reloaded", [bash("echo started > here.txt; sleep 14; echo finished"), "Done."]);
	await say(one);
	await new Promise((done) => setTimeout(done, 2000));
	const source = await readFile(join(plugin, "idle.ts"), "utf8");
	await writeFile(join(plugin, "idle.ts"), source.replace("This command was idle", "Reloaded: this command was idle"));
	const { steps } = await t.apply(context);
	assert.match(JSON.stringify(steps), /"changed":\["alerts"\]/);
	reader?.destroy();
	if (process.platform !== "darwin") reader = await readSocket(t.dataDir);
	await until(async () => (await finished()).length > 0);
	assert.match(await toolResult(one), /finished[\s\S]*idle for over 4 seconds/);
});

const finished = async () => (await lines()).filter((line) => "show" in line && line.show.subtitle === "Finished");

it("has no alert for a command that prints, works, or starts others", async () => {
	for (const command of [
		"for n in 1 2 3 4 5 6 7 8 9; do echo $n; sleep 1; done",
		"end=$((SECONDS + 9)); while [ $SECONDS -lt $end ]; do :; done",
		"for n in 1 2 3 4 5 6 7 8 9; do sleep 1; done",
	]) {
		const before = (await lines()).length;
		await say(await session("Busy", [bash(command), "Done."]));
		await until(async () => (await lines()).length > before);
	}
	assert.deepEqual(await idleAlerts(), []);
});

async function until(ready: () => Promise<boolean>): Promise<void> {
	for (let tries = 0; tries < 200; tries++) {
		if (await ready()) return;
		await new Promise((done) => setTimeout(done, 100));
	}
	throw new Error("it never came");
}

/** What the agent was told of its last call. */
async function toolResult(of: SessionId): Promise<string> {
	const client = await t.client(owner, context);
	return client.root(async (ctx) => {
		const talk = withTicks(await ctx.get(AgentConversation, { session: of, conversation: ROOT_MAIN }), "read")!;
		const view = (await untilValue(talk.view, (now) => now !== null, ctx)) as ConversationView;
		return JSON.stringify(view.entries.filter((entry) => entry.kind === "pi.tool-result").at(-1)?.model);
	}, context) as Promise<string>;
}
