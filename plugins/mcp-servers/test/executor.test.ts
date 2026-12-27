import assert from "node:assert/strict";
import { it } from "node:test";
import { appsOf, isExecutor, LIST_APPS } from "../executor.ts";
import { searched } from "../search.ts";
import { ago } from "../time.ts";
import { execute, executorTools } from "./fake-mcp.ts";

it("reads Executor's apps with their accounts, tools and calls", async () => {
	const asked: string[] = [];
	const apps = appsOf(await execute(LIST_APPS, executorTools(asked)));
	assert.ok(typeof apps !== "string", String(apps));
	const [own, boards, mail, maps, notes] = apps;
	assert.equal(own?.calls, null);
	assert.deepEqual(asked, ["app_boards"]);
	assert.deepEqual(boards?.accounts, [{ label: "Team workspace", status: "healthy" }]);
	assert.deepEqual(boards?.icons.map(({ theme }) => theme), ["light", "dark"]);
	assert.equal(boards?.tools?.length, 45);
	assert.deepEqual(boards?.unlisted, ["Boards API"]);
	assert.equal(boards?.calls?.count, 1200);
	assert.deepEqual(mail?.tools, [{ name: "send", title: "Send mail", description: "Sends a letter." }]);
	assert.equal(mail?.accounts[0]?.status, "credentials_rejected");
	assert.equal(mail?.calls?.count, 0);
	assert.equal(maps?.needsAccount, true);
	assert.equal(notes?.needsAccount, false);
	assert.equal(notes?.tools, null);
});

it("says why when Executor doesn't answer with apps", () => {
	assert.equal(appsOf({ isError: true, content: [{ text: "Out of capacity." }] }), "Out of capacity.");
	assert.equal(appsOf({ structuredContent: { status: "approval-required" } }), "approval-required");
	assert.equal(appsOf({ structuredContent: { status: "completed", execution: { ok: false, error: { message: "Not found" } } } }), "Not found");
	assert.equal(typeof appsOf({ structuredContent: { status: "completed", execution: { ok: true, value: [{ id: 1 }] } } }), "string");
	assert.equal(appsOf(null), "");
});

it("knows an Executor by its tools", () => {
	const names = (...all: string[]) => all.map((name) => ({ name }));
	assert.equal(isExecutor(names("resume", "skills", "search", "describe", "call", "execute")), true);
	assert.equal(isExecutor(names("search", "execute")), false);
});

it("searches tools first, then names", () => {
	const tools = [{ name: "send", title: "Send mail", description: "" }, { name: "read", title: "", description: "Reads a letter" }];
	assert.deepEqual(searched("", ["Mail"], tools), { shown: true, tools, byTool: false });
	assert.deepEqual(searched("letter READ", ["Mail"], tools), { shown: true, tools: [tools[1]], byTool: true });
	assert.deepEqual(searched("post", ["Post office"], tools), { shown: true, tools, byTool: false });
	assert.equal(searched("nothing", ["Mail"], tools).shown, false);
});

it("words a time by its largest unit", () => {
	const now = Date.now();
	assert.equal(ago(now - 20_000, now), "just now");
	assert.match(ago(now - 59.8 * 60_000, now), /1 hr/);
	assert.match(ago(now - 3 * 86_400_000, now), /3 days/);
});
