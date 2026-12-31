// GitHub, GitLab and Figma: how one gets in, what agents may do, and the calls Pi makes at Figma itself.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	owner as machineOwner,
	type PagePerson,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import type { CallId } from "../activity.ts";
import { type ConnectionsId, ConnectionsKind, type ServiceTool } from "../contract.ts";
import { PACKS } from "../packs/files.ts";
import { decideTool } from "../rules.ts";
import { AddedCalls, Closed, listAdded, lookAtRest } from "../server/added.ts";
import { type PackFiles, readPack, under, viewOf } from "../server/packs.ts";
import { requestOf, restTools } from "../server/rest.ts";
import { connecting } from "./connect.ts";
import { FakeGoogle } from "./fake-google.ts";
import { FakeWeb, tool } from "./fake-web.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const PRIMITIVES = fileURLToPath(new URL("../../primitives/", import.meta.url));
const packOf = (name: string) => PACKS.map(readPack).find((pack) => pack.name === name)!;
const filesOf = (name: string): PackFiles => PACKS.find((files) => readPack(files).name === name)!;
const service = (name: string): ServiceTool => ({ name, description: "", inputSchema: {}, reads: false, mark: "m" });

describe("a pack for a service with a key", () => {
	const changed = (name: string, change: (ours: Record<string, unknown>) => object, less: string[] = []) => {
		const files = Object.fromEntries(Object.entries(filesOf(name)).filter(([path]) => !less.includes(path)));
		const manifest = JSON.parse(files["plugin.json"]!);
		const ours = manifest.extensions["tech.wizards.connections"];
		manifest.extensions["tech.wizards.connections"] = { ...ours, ...change(ours) };
		return () => readPack({ ...files, "plugin.json": JSON.stringify(manifest) });
	};
	it("names a public page, brings no app beside it, and says where the key goes", () => {
		const key = (console: string) => () => ({ key: { console, steps: [] } });
		assert.throws(changed("github", key("http://github.com/x")), /public https/);
		assert.throws(changed("github", key("https://10.0.0.1/x")), /public https/);
		const app = { console: "https://github.com/x", steps: [], secret: "none", scopes: [] };
		assert.throws(
			changed("github", () => ({ app })),
			/either a key or an app/,
		);
		const { server, ...rest } = JSON.parse(filesOf("figma")["actions.json"]!);
		const open = JSON.stringify({ ...rest, server: { url: server.url } });
		assert.throws(() => readPack({ ...filesOf("figma"), "actions.json": open }), /server\.key/);
	});
});

describe("GitHub and GitLab", () => {
	it("never delete, and ask before every other change", () => {
		for (const [name, gone, asks] of [
			["github", ["delete_file", "delete_repository"], "merge_pull_request"],
			["gitlab", ["delete_pipeline", "delete_project_memory"], "accept_merge_request"],
		] as const) {
			const left = under(packOf(name), [...gone, asks].map(service));
			assert.deepEqual(
				left.map((one) => one.name),
				[asks],
			);
			const [one] = left;
			const rule = decideTool({ s: { [asks]: { rule: "allow", mark: one!.mark } } }, "s", one!).rule;
			assert.equal(rule, "ask");
		}
	});
	it("show what was found with links to GitHub alone", () => {
		const asked = { service: "added-1", title: "GitHub", url: packOf("github").mcp };
		const items = [
			{ title: "Login fails", html_url: "https://github.com/a/b/issues/1", state: "open", user: { login: "ann" } },
			{ title: "Trick", html_url: "https://github.com.evil.example/1", state: "closed" },
		];
		const result = { content: [{ type: "text", text: JSON.stringify({ total_count: 2, items }) }] };
		const view = viewOf(asked, packOf("github"), "search_issues", result)!;
		assert.deepEqual(
			view.items.map(({ link }) => link),
			["https://github.com/a/b/issues/1", undefined],
		);
		assert.deepEqual(view.items[0]!.fields[0]!.words, { en: "Open", de: "Offen" });
	});
});

describe("GitHub, on a real server", () => {
	let google: FakeGoogle;
	let web: FakeWeb;
	let t: TestServer;
	let owner: PagePerson;
	let place: WorkspaceId;
	let thing: ConnectionsId;
	const { as, edit } = connecting(() => ({ google, owner, place, t, thing }));
	beforeEach(async () => {
		google = new FakeGoogle();
		google.install();
		web = new FakeWeb();
		web.tools = [tool("issue_write")];
		await web.install();
		t = await testServer({ plugins: [PRIMITIVES, ROOT, TEST_MODEL_PROVIDER] }, context);
		owner = await machineOwner(t, context);
		await t.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			place = await things.pi({}, ctx);
			const by = { kind: "person", person: owner.person } as const;
			const made = { workspace: place, name: "Connections", input: {}, by };
			thing = (await makeThing(things, ConnectionsKind, made, ctx)).thing;
		}, context);
	});
	afterEach(async () => {
		try {
			await t?.close(context);
		} finally {
			web.uninstall();
			google.uninstall();
		}
	});
	it("asks for a key although its server wants an app, at the address the pack knows", async () => {
		const { added, unfit } = await as(owner, async (ctx) =>
			(await edit(ctx)).look({ url: "https://api.githubcopilot.com/mcp" }, ctx),
		);
		assert.equal(unfit, "");
		assert.deepEqual([added.title, added.signIn, added.url], ["GitHub", "key", "https://api.githubcopilot.com/mcp/"]);
		assert.deepEqual(added.header, { name: "Authorization", before: "Bearer " });
		assert.deepEqual(
			(await listAdded(added, { key: web.key }, undefined)).map(({ name }) => name),
			["issue_write"],
		);
		await assert.rejects(listAdded(added, { key: "wrong" }, undefined), Closed);
	});
});

describe("Figma", () => {
	const figma = packOf("figma");
	const rest = figma.rest!;
	let web: FakeWeb;
	beforeEach(async () => {
		web = new FakeWeb();
		web.rest["/v1/me"] = { body: { id: "1", handle: "Ann", img_url: "x" } };
		await web.install();
	});
	afterEach(() => web.uninstall());

	it("tells a wrong key while connecting, and lists its tools with a right one", async () => {
		const { added, unfit } = await lookAtRest("", figma);
		assert.deepEqual([unfit, added.signIn, added.header.name], ["", "key", "X-Figma-Token"]);
		await assert.rejects(listAdded(added, { key: "wrong" }, rest), Closed);
		const tools = await listAdded(added, { key: web.key }, rest);
		assert.deepEqual(
			tools.filter(({ reads }) => !reads).map(({ name }) => name),
			["add-comment", "answer-comment"],
		);
	});

	it("takes no key that may not even say whose it is", async () => {
		const { added } = await lookAtRest("", figma);
		web.rest["/v1/me"] = { status: 403, body: { err: "Invalid scope" } };
		await assert.rejects(listAdded(added, { key: web.key }, rest), Closed);
	});

	it("says it when one file can't be opened, and the sign-in stays", async () => {
		const { added } = await lookAtRest("", figma);
		web.rest["/v1/files/abc/meta"] = { status: 403, body: { err: "Not yours" } };
		const mark = restTools(rest).find(({ name }) => name === "get-file-info")!.mark;
		const round = await new AddedCalls().send(
			"line-1" as CallId,
			added,
			{ key: web.key },
			{ tool: "get-file-info", arguments: { file_key: "abc" } },
			{ mark, rest, listed: (tools) => tools },
		);
		assert.ok(round.kind === "complete" && round.result.isError);
		assert.match(JSON.stringify(round.result), /Figma answered 403/);
	});

	it("asks for the parts by their ids and puts a comment on its frame", () => {
		const added = { url: "https://api.figma.com" };
		const parts = requestOf(rest, added, "read-parts", { file_key: "abc", ids: "1:2,3:4" });
		assert.equal(parts.url.pathname, "/v1/files/abc/nodes");
		assert.equal(parts.url.searchParams.get("ids"), "1:2,3:4");
		const put = { file_key: "abc", node_id: "1:2", message: "Too small" };
		assert.deepEqual(requestOf(rest, added, "add-comment", put).body, {
			client_meta: { node_id: "1:2", node_offset: { x: 0, y: 0 } },
			message: "Too small",
		});
		assert.deepEqual(
			requestOf(rest, added, "answer-comment", { file_key: "abc", comment_id: "9", message: "Yes" }).body,
			{ comment_id: "9", message: "Yes" },
		);
		assert.throws(() => requestOf(rest, added, "read-file", { file_key: "../me", depth: 1 }), /is an id/);
	});
});
