// A task cleaned up in Command is looked back at by Autoretro, and its worktree and chat go whatever comes of that. Needs a checkout of
// Autoretro in AUTORETRO.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { type Ctx, BACKGROUND_CONTEXT as context, idOf, type KindName, type PiRoamPrincipal, type SessionId, sessionOf, ThingsList, until, uuidv7, Workspace, type WorkspaceId, withTicks } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { Machine } from "@earendil-works/pi-roam/v1/environments";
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

type Case = {
	/** What the copy runs in its shell before it reports, in the worktree. */
	readonly runs?: string;
	readonly report?: string;
	readonly found?: readonly string[];
	readonly autoretro?: false;
	readonly limit?: string;
	readonly meanwhile?: "write" | "again";
	/** The worktree and the chat stay. */
	readonly stays?: true;
};
const CASES: Readonly<Record<string, Case>> = {
	"puts what Autoretro finds on the list, with a shell in the worktree, then both go": { runs: "pwd > ../saw", report: REPORT, found: ["Check the lockfile in CI", "Say where the dev server runs"] },
	"lets them go when it finds nothing": {},
	"lets them go when the model gives no report": { report: "" },
	"lets them go when it takes too long": { runs: "sleep 30", limit: "1500" },
	"lets them go at once when cleaned up again": { runs: "sleep 30", meanwhile: "again" },
	"lets them go at once without Autoretro": { autoretro: false },
	"keeps both when somebody writes in the chat meanwhile": { meanwhile: "write", stays: true },
	"keeps both when new work came into the worktree": { runs: "echo mine > new.txt", stays: true },
	"keeps both when a commit came into it": { runs: "git -c user.name=a -c user.email=a@b commit -q --allow-empty -m new", stays: true },
};

for (const [name, { runs, report = "Nothing to improve.", found = [], autoretro = true, limit, meanwhile, stays = false }] of Object.entries(CASES))
	it(name, { skip: autoretro && AUTORETRO === undefined ? "AUTORETRO names no checkout" : false }, async () => {
		process.env.COMMAND_LINEAR_CONFIG = "/nonexistent";
		process.env.FRICTION_MODEL = "none";
		if (limit !== undefined) process.env.COMMAND_LOOK_BACK_MS = limit;
		const root = await realpath(await mkdtemp(join(tmpdir(), "friction-back-")));
		const sh = (command: string) => execFileSync("sh", ["-c", command], { cwd: root, stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
		sh("git init -q -b main repo && git init -q --bare origin.git && cd repo && git -c user.name=a -c user.email=a@b commit -q --allow-empty -m one");
		sh("cd repo && git remote add origin ../origin.git && git push -q origin main && git worktree add -q ../tree -b jal/task");
		const tree = join(root, "tree");
		const t = await testServer({ plugins: [at("../../primitives/"), at("../../command/"), at("../"), ...(autoretro ? [AUTORETRO!] : []), TEST_MODEL_PROVIDER] }, context);
		try {
			const owner = await machineOwner(t, context);
			const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);
			const as = async <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => (await t.client(owner, context)).root(fn, context);
			const by = { kind: "person", person: owner.person } as const;
			const pi = await asServer(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx));
			const script = ["Done.", ...(runs === undefined ? [] : [callAnswer("bash", { command: runs })]), report];
			const provider = await testModelProvider(t, { workspace: pi, by: owner, script }, context);
			const session: SessionId = await asServer(async (ctx) => {
				const things = await ctx.get(Things, {});
				const { workspace } = await makeWorkspace(things, Project, { workspace: pi, name: "shop", input: { folder: ids.folder(tree) }, by }, ctx);
				const input = { model: { provider, model: ids.model("faux-1"), thinking: "off" } } as const;
				return sessionOf((await makeWorkspace(things, SessionWorkspace, { workspace, name: "Checkout", input, by }, ctx)).workspace);
			});
			const write = (text: string) =>
				as(async (ctx) => withTicks(await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN }), "send")!.submit({ parts: [text], whenBusy: "steer", requestId: uuidv7() }, ctx));
			await write("Go.");
			await as(async (ctx) => {
				const chat = await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN });
				await until(withTicks(chat, "read")!.view, (view) => JSON.stringify(view ?? "").includes("Done."), within("the answer", ctx));
			});
			const machine = await as(async (ctx) => (await until((await ctx.get(ThingsList, { workspace: pi, kind: Machine.name, from: "" })).list, ({ rows }) => rows.length > 0, within("a machine", ctx))).rows[0]!.thing);
			const onBoard = <T>(fn: (board: NonNullable<Awaited<ReturnType<typeof boardOf>>>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => as(async (ctx) => fn((await boardOf(pi, ctx))!, ctx));
			const archived = () => as(async (ctx) => ctx.get(Workspace, { workspace: session as string as WorkspaceId }).then((held) => (held.release(), false), () => true));
			await onBoard((board, ctx) => board.launched({ session, title: "Checkout", folder: join(root, "repo"), branch: "jal/task", worktree: tree, machine }, ctx));

			const settle = () => onBoard((board, ctx) => board.settle({ session }, ctx));
			const settled = await settle();
			assert.deepEqual([settled.worktree, settled.archived, settled.lookingBack], autoretro ? ["kept", true, true] : ["removed", true, undefined]);
			assert.equal(existsSync(tree), autoretro);
			if (meanwhile === "write") await write("One more thing.");
			if (meanwhile === "again") {
				assert.equal((await settle()).worktree, "removed");
				assert.equal(await archived(), true);
			}

			const over = () => onBoard(async (board, ctx) => (await until(board.board, () => true, ctx)).tasks.every((task) => task.lookingBack === undefined));
			for (let n = 0; n < 60 && !(await over()); n++) {
				await onBoard((board, ctx) => board.deliver({}, ctx));
				await new Promise((resolve) => setTimeout(resolve, 250));
			}
			assert.equal(await over(), true);
			assert.deepEqual([existsSync(tree), await archived()], [stays, !stays]);
			assert.match(sh("git -C repo branch --list jal/task"), /jal\/task/);
			if (found.length > 0) assert.equal(await readFile(join(root, "saw"), "utf8"), `${tree}\n`);
			const problems = await as(async (ctx) => until((await ctx.get(Log, {})).problems, () => true, ctx));
			assert.deepEqual(problems.map(({ kind, subject }) => [kind, subject]).sort(), found.map((subject) => ["retro", subject]));
		} finally {
			delete process.env.COMMAND_LOOK_BACK_MS;
			delete process.env.FRICTION_MODEL;
			await t.close(context);
			await rm(root, { recursive: true, force: true });
		}
	});

async function boardOf(pi: WorkspaceId, ctx: Ctx<PiRoamPrincipal>) {
	const things = await ctx.get(ThingsList, { workspace: pi, kind: "jalco.command.board" as KindName, from: "" });
	const { rows } = await until(things.list, (list) => list.rows.length > 0, within("the board", ctx));
	return withTicks(await ctx.get(BoardKind.contract, { workspace: pi, thing: idOf(BoardKind, rows[0]!)! }), "write");
}
