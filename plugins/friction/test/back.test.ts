// A task cleaned up in Command is looked back at by Autoretro, and its chat goes whatever comes of that. Needs a checkout of
// Autoretro in AUTORETRO.
import assert from "node:assert/strict";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { type Ctx, BACKGROUND_CONTEXT as context, idOf, type KindName, type PiRoamPrincipal, type SessionId, sessionOf, ThingsList, until, uuidv7, Workspace, type WorkspaceId, withTicks } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, ROOT_MAIN, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { callAnswer, ids, owner as machineOwner, TEST_MODEL_PROVIDER, testModelProvider, testServer, within } from "@earendil-works/pi-roam/v1/testing";
import { BoardKind } from "../../command/contract.ts";
import { Log } from "../contract.ts";
import { findingsIn } from "../report.ts";

const AUTORETRO = process.env.AUTORETRO;
const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const REPORT = `Two things.

## 1. Check the lockfile in CI

- **Category**: automated checks
- **What happened**: It drifted twice.
- **Proposal**: Run \`npm ci\` in \`ci.yml\`.
- **Applies to**: this repository

## Say where the dev server runs

\`\`\`md
## Not a finding
\`\`\`
`;

it("finds each section with its proposal", () => {
	assert.deepEqual(findingsIn(REPORT), [
		{ title: "Check the lockfile in CI", detail: "Run `npm ci` in `ci.yml`." },
		{ title: "Say where the dev server runs", detail: "```md ## Not a finding ```" },
	]);
	assert.deepEqual(findingsIn("Nothing to improve."), []);
});

for (const [name, plugins, script, found] of [
	["puts what Autoretro finds on the list, then the chat goes", ["autoretro"], ["Done.", REPORT], ["Check the lockfile in CI", "Say where the dev server runs"]],
	["lets the chat go when it finds nothing", ["autoretro"], ["Done.", "Nothing to improve."], []],
	["lets the chat go when the model gives no report", ["autoretro"], ["Done.", ""], []],
	["lets the chat go when it takes too long", ["autoretro", "late"], ["Done.", callAnswer("bash", { command: "sleep 30" })], []],
	["keeps the chat when somebody writes in it meanwhile", ["autoretro", "wrote"], ["Done.", "Nothing to improve."], []],
	["lets the chat go at once without Autoretro", [], ["Done."], []],
] as const)
	it(name, { skip: plugins.length > 0 && AUTORETRO === undefined ? "AUTORETRO names no checkout" : false }, async () => {
		process.env.COMMAND_LINEAR_CONFIG = "/nonexistent";
		process.env.FRICTION_MODEL = "none";
		if ((plugins as readonly string[]).includes("late")) process.env.COMMAND_LOOK_BACK_MS = "1500";
		const folder = await realpath(await mkdtemp(join(tmpdir(), "friction-back-")));
		const t = await testServer({ plugins: [at("../../primitives/"), at("../../command/"), at("../"), ...(plugins.length > 0 ? [AUTORETRO!] : []), TEST_MODEL_PROVIDER] }, context);
		try {
			const owner = await machineOwner(t, context);
			const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);
			const as = async <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => (await t.client(owner, context)).root(fn, context);
			const pi = await asServer(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx));
			const provider = await testModelProvider(t, { workspace: pi, by: owner, script }, context);
			const project = await asServer(async (ctx) =>
				(await makeWorkspace(await ctx.get(Things, {}), Project, { workspace: pi, name: "shop", input: { folder: ids.folder(folder) }, by: { kind: "person", person: owner.person } }, ctx)).workspace,
			);
			const session: SessionId = await asServer(async (ctx) =>
				sessionOf((await makeWorkspace(await ctx.get(Things, {}), SessionWorkspace, { workspace: project, name: "Checkout", input: { model: { provider, model: ids.model("faux-1"), thinking: "off" } }, by: { kind: "person", person: owner.person } }, ctx)).workspace),
			);
			await as(async (ctx) => {
				const chat = await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN });
				await withTicks(chat, "send")!.submit({ parts: ["Go."], whenBusy: "steer", requestId: uuidv7() }, ctx);
				await until(withTicks(chat, "read")!.view, (view) => JSON.stringify(view ?? "").includes("Done."), within("the answer", ctx));
			});
			const onBoard = <T>(fn: (board: NonNullable<Awaited<ReturnType<typeof boardOf>>>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => as(async (ctx) => fn((await boardOf(pi, ctx))!, ctx));
			await onBoard((board, ctx) => board.launched({ session, title: "Checkout", folder: "/nowhere" }, ctx));
			// As its worktree goes.
			await rm(folder, { recursive: true });
			const settled = await onBoard((board, ctx) => board.settle({ session }, ctx));
			assert.equal(settled.archived, true);
			assert.equal(settled.lookingBack, plugins.length > 0 ? true : undefined);

			const wrote = (plugins as readonly string[]).includes("wrote");
			if (wrote) await as(async (ctx) => withTicks(await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN }), "send")!.submit({ parts: ["One more thing."], whenBusy: "steer", requestId: uuidv7() }, ctx));
			const over = () => onBoard(async (board, ctx) => (await until(board.board, () => true, ctx)).tasks.every((task) => task.lookingBack === undefined));
			const archived = () => as(async (ctx) => ctx.get(Workspace, { workspace: session as string as WorkspaceId }).then((held) => (held.release(), false), () => true));
			for (let n = 0; n < 60 && !(await over()); n++) {
				await onBoard((board, ctx) => board.deliver({}, ctx));
				await new Promise((resolve) => setTimeout(resolve, 250));
			}
			assert.equal(await archived(), !wrote);
			const problems = await as(async (ctx) => until((await ctx.get(Log, {})).problems, () => true, ctx));
			assert.deepEqual(problems.map(({ kind, subject }) => [kind, subject]).sort(), found.map((subject) => ["retro", subject]));
		} finally {
			delete process.env.COMMAND_LOOK_BACK_MS;
			delete process.env.FRICTION_MODEL;
			await t.close(context);
		}
	});

async function boardOf(pi: WorkspaceId, ctx: Ctx<PiRoamPrincipal>) {
	const things = await ctx.get(ThingsList, { workspace: pi, kind: "jalco.command.board" as KindName, from: "" });
	const { rows } = await until(things.list, (list) => list.rows.length > 0, within("the board", ctx));
	return withTicks(await ctx.get(BoardKind.contract, { workspace: pi, thing: idOf(BoardKind, rows[0]!)! }), "write");
}
