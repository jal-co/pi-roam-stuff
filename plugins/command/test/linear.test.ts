// Linear's setup, against a stand-in for Linear and one for 1Password's `op`: a file, a reference and a pasted key.
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, until, withTicks } from "@earendil-works/pi-roam/v1";
import { FileVaultKind } from "@earendil-works/pi-roam/v1/secrets";
import { makeThing, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { owner, person, type TestServer, testServer, thingsStore, within } from "@earendil-works/pi-roam/v1/testing";
import { type BoardId, BoardKind } from "../contract.ts";
import { LinearSetup, NOT_SET_UP } from "../linear-setup.ts";
import { opRead } from "../linear.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const NAMES = ["COMMAND_OP", "COMMAND_LINEAR_API", "COMMAND_LINEAR_CONFIG", "OP_SERVICE_ACCOUNT_TOKEN"] as const;
const was = NAMES.map((name) => [name, process.env[name]] as const);

let folder: string;
let linear: Server;
let server: TestServer;
/** The keys Linear was asked with. */
const asked: string[] = [];

before(async () => {
	folder = await mkdtemp(join(tmpdir(), "command-linear-"));
	linear = createServer((request, response) => {
		const key = request.headers.authorization ?? "";
		asked.push(key);
		const none = { nodes: [] };
		response.writeHead(/good/.test(key) ? 200 : 401, { "content-type": "application/json" });
		response.end(JSON.stringify(/good/.test(key) ? { data: { viewer: { id: "me", open: none, done: none } } } : { errors: [{ message: "no" }] }));
	});
	await new Promise<void>((resolve) => linear.listen(0, "127.0.0.1", resolve));
	await writeFile(
		join(folder, "op"),
		`#!/bin/sh\necho "\${OP_SERVICE_ACCOUNT_TOKEN-unset}" > '${join(folder, "saw")}'\n[ "$OP_SERVICE_ACCOUNT_TOKEN" = service ] || exit 1\ncase "$3" in *file*) echo good-file;; *bad*) echo refused;; *) echo good-reference;; esac\n`,
		{ mode: 0o755 },
	);
	process.env.COMMAND_OP = join(folder, "op");
	process.env.COMMAND_LINEAR_API = `http://127.0.0.1:${(linear.address() as AddressInfo).port}`;
	process.env.COMMAND_LINEAR_CONFIG = join(folder, "linear.json");
	process.env.OP_SERVICE_ACCOUNT_TOKEN = "service";
	server = await testServer({ plugins: [at("../../primitives/"), at("../")], dataDir: join(folder, "data") }, context);
	await server.host.root(async (root) => {
		await until((await root.get(OneThing, { kind: FileVaultKind.name })).thing, (id) => id !== "", within("the file vault", context));
	}, context);
});
after(async () => {
	await server?.close(context);
	linear?.close();
	for (const [name, value] of was) {
		if (value === undefined) delete process.env[name];
		else process.env[name] = value;
	}
	await rm(folder, { recursive: true, force: true });
});

it("hands op the service account's token when there is one, and no empty one otherwise", async () => {
	delete process.env.OP_SERVICE_ACCOUNT_TOKEN;
	await assert.rejects(opRead("op://Vault/Linear/key"), /1Password didn't give the Linear key/);
	assert.equal((await readFile(join(folder, "saw"), "utf8")).trim(), "unset");
	process.env.OP_SERVICE_ACCOUNT_TOKEN = "service";
	assert.equal((await opRead("op://Vault/Linear/key")).trim(), "good-reference");
});

it("reads Linear with the file's key, then the one set on the board, and never keeps one Linear refuses", async () => {
	const as = await owner(server, context);
	const client = await server.client(as, context);
	const board: BoardId = await server.host.root(async (root) => {
		const things = await root.get(Things, {});
		return (await makeThing(things, BoardKind, { workspace: await things.pi({}, root), name: "Command", input: {}, by: { kind: "person", person: as.person } }, root)).thing;
	}, context);
	const pi = (await thingsStore(server.host, context)).pi;
	const held = await client.get(BoardKind.contract, { workspace: pi, thing: board }, context);
	const setup = await client.get(LinearSetup, {}, context);
	/** The board after it read Linear, and the key it read with. */
	const read = async () => {
		asked.length = 0;
		await withTicks(held, "write")!.refresh({ force: true }, context);
		const now = await until(withTicks(held, "read")!.board, () => true, within("the board", context));
		return { problem: now.problem, folders: now.folders, key: asked[0] };
	};
	const save = (over: { reference?: string; pasted?: string; folders?: { team: string; folder: string }[] }) =>
		setup.save({ board, reference: "", pasted: "", folders: [], ...over }, context);

	assert.deepEqual(await setup.read({}, context), { key: "none", reference: "", folders: [] });
	assert.equal((await read()).problem, NOT_SET_UP);

	await writeFile(join(folder, "linear.json"), JSON.stringify({ tokenRef: "op://Vault/file/key", repositories: { ENG: "/srv/eng" } }));
	assert.deepEqual(await setup.read({}, context), { key: "file", reference: "op://Vault/file/key", folders: [{ team: "ENG", folder: "/srv/eng" }] });
	assert.deepEqual(await read(), { problem: undefined, folders: [{ team: "ENG", folder: "/srv/eng" }], key: "Bearer good-file" });

	const WEB = [{ team: "WEB", folder: "~/dev/web" }];
	assert.deepEqual(await save({ reference: "op://Vault/Linear/key", folders: WEB }), { key: "reference", reference: "op://Vault/Linear/key", folders: WEB });
	assert.deepEqual(await read(), { problem: undefined, folders: WEB, key: "Bearer good-reference" });

	await assert.rejects(save({ pasted: "wrong" }), /doesn't take this key/);
	await assert.rejects(save({ reference: "op://Vault/bad/key" }), /doesn't take this key/);
	await assert.rejects(save({ folders: [{ team: "WEB", folder: "web" }] }), /full path/);
	assert.equal((await read()).key, "Bearer good-reference");

	assert.deepEqual(await save({ pasted: " good-pasted-key " }), { key: "pasted", reference: "", folders: [] });
	assert.equal((await read()).key, "Bearer good-pasted-key");
	// Saved again without a new key, only the folders change.
	assert.equal((await save({ folders: WEB })).key, "pasted");
	assert.equal((await read()).key, "Bearer good-pasted-key");
	assert.equal((await save({ reference: "op://Vault/Linear/key" })).key, "reference");

	for (const entry of await readdir(join(folder, "data"), { recursive: true, withFileTypes: true }))
		if (entry.isFile()) assert.ok(!(await readFile(join(entry.parentPath, entry.name))).includes("good-pasted-key"), entry.name);

	const ann = await server.client(await person(server, { name: "Ann", in: [pi], role: "editor" }, context), context);
	await assert.rejects(async () => (await ann.get(LinearSetup, {}, context)).read({}, context));
	setup.release();
	held.release();
});
