// The owner's sign-in and page, and who is kept out.
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type SessionId, until } from "@earendil-works/pi-roam/v1";
import { FileVaultKind } from "@earendil-works/pi-roam/v1/secrets";
import { OneThing } from "@earendil-works/pi-roam/v1/server";
import { ids, owner, person, type TestServer, testServer, thingsStore, within } from "@earendil-works/pi-roam/v1/testing";
import { Page, Use } from "../contract.ts";
import { onePasswordPlugin } from "../plugin.ts";
import { fakeOp, VALUE } from "./fake-op.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

let folder: string;
let server: TestServer;
before(async () => {
	folder = await mkdtemp(join(tmpdir(), "onepassword-"));
	process.env.ONEPASSWORD_OP = await fakeOp(folder);
	delete process.env.OP_SERVICE_ACCOUNT_TOKEN;
	server = await testServer({ plugins: [at("../../primitives/"), at("../")], dataDir: join(folder, "data") }, context);
	await server.host.root(async (root) => {
		await until((await root.get(OneThing, { kind: FileVaultKind.name })).thing, (id) => id !== "", within("the file vault", context));
	}, context);
});
after(async () => {
	await server?.close(context);
	await rm(folder, { recursive: true, force: true });
});

const ownersPage = async () => (await server.client(await owner(server, context), context)).get(Page, {}, context);

it("signs in with what was pasted, lists names, and signs out", async () => {
	const page = await ownersPage();
	assert.equal((await page.read({ fresh: false }, context)).trouble, "signedOut");
	const wrong = await page.signIn({ token: "bad" }, context);
	assert.deepEqual([wrong.trouble, wrong.own], ["signedOut", false]);

	const state = await page.signIn({ token: " good\n" }, context);
	assert.deepEqual([state.trouble, state.own, state.items.length], [null, true, 5]);
	assert.ok(!JSON.stringify(state).includes(VALUE));
	const ref = { vault: "vaultagents1", item: "itemdeploykey" };
	const fields = await page.fields(ref, context);
	assert.deepEqual(fields.map(({ kind }) => kind), ["secret", "text"]);
	assert.ok(!JSON.stringify(fields).includes(VALUE));

	assert.deepEqual((await page.setAlways({ ref, on: true }, context)).always.map(({ title }) => title), ["Deploy key"]);
	assert.deepEqual((await page.setAlways({ ref, on: false }, context)).always, []);

	const out = await page.signOut({}, context);
	assert.deepEqual([out.trouble, out.own, out.items], ["signedOut", false, []]);
	page.release();
});

it("says that op is missing", async () => {
	const page = await ownersPage();
	const kept = process.env.ONEPASSWORD_OP;
	process.env.OP_SERVICE_ACCOUNT_TOKEN = "good";
	process.env.ONEPASSWORD_OP = "/nonexistent/op";
	try {
		assert.equal((await page.read({ fresh: true }, context)).trouble, "noOp");
	} finally {
		process.env.ONEPASSWORD_OP = kept;
		page.release();
	}
});

it("keeps out all but the owner and the session's own worker, and gives nothing that wasn't allowed", async () => {
	const store = await thingsStore(server.host, context);
	const session = (await store.makeWorkspace(
		{ kind: ids.kind("pi.sessions.session"), workspace: store.pi, name: "Test", input: {}, by: { kind: "plugin", plugin: onePasswordPlugin.name } },
		context,
	)) as SessionId;
	const ann = await person(server, { name: "Ann", in: [session], role: "participant" }, context);
	const anns = await server.client(ann, context);
	await assert.rejects(async () => (await anns.get(Page, {}, context)).read({ fresh: false }, context));
	await assert.rejects(async () => (await anns.get(Use, { session }, context)).search({ query: "" }, context));

	const use = await (await server.client({ kind: "worker", session }, context)).get(Use, { session }, context);
	const wanted = [{ item: "Deploy key", env: "DEPLOY" }];
	assert.equal((await use.missing({ wanted, command: "x" }, context)).length, 1);
	await assert.rejects(use.take({ wanted, command: "x" }, context), /hasn't allowed/);
	use.release();
});

it("writes no value to the Pi's folder", async () => {
	const entries = await readdir(join(folder, "data"), { recursive: true, withFileTypes: true });
	assert.ok(entries.some((entry) => entry.isFile()));
	for (const entry of entries)
		if (entry.isFile()) assert.ok(!(await readFile(join(entry.parentPath, entry.name))).includes(VALUE), entry.name);
});
