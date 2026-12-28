// The words kept of a cleaned up chat go when it is removed for good, also those of a chat removed before Command knew of
// it; those of a chat that is only put away stay.
import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	BACKGROUND_CONTEXT as context,
	sessionOf,
	withTicks,
	Workspace,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	ids,
	owner as machineOwner,
	TEST_MODEL_PROVIDER,
	testModelProvider,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { ChatWords } from "../words.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

async function opened() {
	const t = await testServer({ plugins: [at("../../primitives/"), at("../"), TEST_MODEL_PROVIDER] }, context);
	const owner = await machineOwner(t, context);
	const by = { kind: "person", person: owner.person } as const;
	const pi = await t.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
	const provider = await testModelProvider(t, { workspace: pi, by: owner }, context);
	const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
	const client = await t.client(owner, context);
	return {
		t,
		make: (name: string) =>
			t.host.root(
				async (ctx) =>
					sessionOf(
						(
							await makeWorkspace(
								await ctx.get(Things, {}),
								SessionWorkspace,
								{ workspace: pi, name, input: { model }, by },
								ctx,
							)
						).workspace,
					),
				context,
			),
		keep: (session: ReturnType<typeof ids.session>, text: string) =>
			t.host.root(async (ctx) => (await ctx.get(ChatWords, {})).keep({ session, text }, ctx), context),
		kept: (sessions: ReturnType<typeof ids.session>[]) =>
			t.host.root(
				async (ctx) =>
					(await (await ctx.get(ChatWords, {})).find({ words: [], sessions }, ctx)).map((row) => row.session),
				context,
			),
		move: async (session: ReturnType<typeof ids.session>, how: "archive" | "remove") =>
			client.root(async (ctx) => {
				const move = withTicks(await ctx.get(Workspace, { workspace: pi }), "move")!;
				const id: string = session;
				// SAFETY: a session's row in its workspace has the session's id.
				const workspace = id as WorkspaceId;
				await (how === "archive"
					? move.archiveWorkspace({ workspace, archived: true }, ctx)
					: move.removeWorkspace({ workspace }, ctx));
			}, context),
	};
}

async function eventually(check: () => Promise<void>): Promise<void> {
	const until = Date.now() + 15_000;
	for (;;)
		try {
			return await check();
		} catch (error) {
			if (Date.now() > until) throw error;
			await new Promise((resolve) => setTimeout(resolve, 100));
		}
}

it("forgets a chat's words as it is removed for good, and keeps those of one put away", async () => {
	const { t, make, keep, kept, move } = await opened();
	try {
		const [removed, away] = [await make("Removed"), await make("Put away")];
		for (const session of [removed, away]) {
			await keep(session, "the kerning");
			await move(session, "archive");
		}
		assert.deepEqual(await kept([removed, away]), [removed, away]);
		await move(removed, "remove");
		await eventually(async () => assert.deepEqual(await kept([removed, away]), [away]));
	} finally {
		await t.close(context);
	}
});

it("forgets the words of chats that were gone before, at the server's first sweep", async () => {
	process.env.COMMAND_SWEEP_MS = "4000";
	const { t, make, keep, kept, move } = await opened().finally(() => delete process.env.COMMAND_SWEEP_MS);
	try {
		const [open, away] = [await make("Open"), await make("Put away")];
		// More than one page of them, before and after those that stay.
		const gone = Array.from({ length: 45 }, (_, at) => ids.session(`${at % 2 ? "0" : "z"}-gone-${at}`));
		for (const session of [...gone, open, away]) await keep(session, "the kerning");
		await move(away, "archive");
		assert.equal((await kept([...gone, open, away])).length, 47);
		await eventually(async () => assert.deepEqual(await kept([...gone, open, away]), [open, away]));
	} finally {
		await t.close(context);
	}
});
