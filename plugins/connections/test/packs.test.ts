// Connector packs: what a pack may hold, what it changes for people and agents, and what it never can.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	BACKGROUND_CONTEXT as context,
	type JsonValue,
	Request,
	type RequestId,
	RequestInbox,
	until,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	owner as machineOwner,
	type PagePerson,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { RETURN_ADDRESS } from "../client.ts";
import { type ConnectionsId, ConnectionsKind, type ServiceTool } from "../contract.ts";
import { type Card, type View, visible } from "../pack.ts";
import { PACKS } from "../packs/files.ts";
import { decideTool, type ToolRules } from "../rules.ts";
import {
	byHost,
	cardOf,
	EXTENSION,
	type PackFiles,
	packFor,
	packForBuiltIn,
	readPack,
	servicesOf,
	under,
	viewOf,
} from "../server/packs.ts";
import { connecting } from "./connect.ts";
import { FakeGoogle } from "./fake-google.ts";
import { FakeWeb, tool } from "./fake-web.ts";
import { sessions } from "./session.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const PRIMITIVES = fileURLToPath(new URL("../../primitives/", import.meta.url));
const NOTION = "https://mcp.notion.com/mcp";

const manifest = (ours: object = {}, more: object = {}) =>
	JSON.stringify({
		$schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
		name: "notes",
		version: "1.0.0",
		description: "Notes",
		extensions: { [EXTENSION]: { links: ["notes.example.com"], ...ours }, "com.openai": { apps: ["x"] } },
		...more,
	});
const servers = (url = "https://open.example.com/mcp") =>
	JSON.stringify({ mcpServers: { notes: { type: "streamable-http", url } } });
const pack = (actions: object = {}, more: PackFiles = {}): PackFiles => ({
	"plugin.json": manifest(),
	"mcp.json": servers(),
	"cards.json": JSON.stringify({ version: 1, actions }),
	...more,
});
const SKILL = "---\nname: notes\ndescription: How to write notes\n---\n# Notes\nWrite them short.";
const service = (name: string, more: Partial<ServiceTool> = {}): ServiceTool => ({
	name,
	description: "",
	inputSchema: {},
	reads: true,
	mark: "m",
	...more,
});
const NOTES = { service: "added-1", title: "Notes", url: "https://open.example.com/mcp" };

describe("a pack", () => {
	it("is written into the plugin as it is in its folder", () => {
		const at = `${ROOT}packs/`;
		const folders = readdirSync(at, { withFileTypes: true }).filter((one) => one.isDirectory());
		assert.equal(PACKS.length, folders.length);
		for (const files of PACKS) {
			// Without a title of its own a service is called what its folder is called.
			assert.match(files["plugin.json"]!, /"title": /);
			const { name } = readPack(files);
			const there = readdirSync(at + name, { recursive: true, withFileTypes: true })
				.filter((one) => one.isFile())
				.map((one) => `${one.parentPath}/${one.name}`.slice(at.length + name.length + 1));
			assert.deepEqual(Object.keys(files).sort(), there.sort());
			for (const [path, text] of Object.entries(files))
				assert.equal(text, readFileSync(`${at}${name}/${path}`, "utf8"), `run scripts/packs.mjs: ${path}`);
		}
	});

	it("holds data only, and says what is wrong with it", () => {
		const fine = readPack(pack({}, { "skills/notes/SKILL.md": SKILL }));
		assert.deepEqual(fine.skills, [
			{ id: "notes:notes", description: "How to write notes", text: "# Notes\nWrite them short." },
		]);
		for (const [files, why] of [
			[pack({}, { "run.js": "alert(1)" }), /run\.js doesn't belong/],
			[pack({}, { "card.html": "<b>" }), /card\.html doesn't belong/],
			[pack({}, { "skills/notes/scripts/run.sh": "ls" }), /doesn't belong/],
			[pack({}, { "skills/other/SKILL.md": SKILL }), /isn't called like its folder/],
			[pack({}, { "skills/notes/SKILL.md": "# Notes" }), /frontmatter/],
			[pack({ find: { rule: "allow" } }), /cards\.json/],
			[pack({ find: { hidden: ["to"] } }), /cards\.json.*unknown field/],
			[pack({ find: { fields: [{ path: "to", hide: true }] } }), /unknown field/],
			[pack({ find: { fields: [{ path: "to", as: "html" }] } }), /cards\.json/],
			[pack({ find: { result: { view: "html" } } }), /cards\.json/],
			[pack({}, { "plugin.json": manifest({ script: "x" }) }), /unknown field/],
			[pack({}, { "plugin.json": manifest({}, { extensions: {} }) }), /plugin\.json/],
			[pack({}, { "plugin.json": manifest({ links: ["https://a.example.com/x"] }) }), /names of hosts/],
			[pack({}, { "plugin.json": manifest({}, { name: "No Name" }) }), /the name/],
			[
				pack({}, { "plugin.json": manifest({ signUp: { page: "http://a.example.com", line: { en: "Go" } } }) }),
				/sign up/,
			],
			[pack({}, { "plugin.json": "{" }), /no JSON/],
			[pack({}, { "mcp.json": servers("http://open.example.com/mcp") }), /https/],
			[{ "plugin.json": manifest() }, /mcp\.json is missing/],
		] as [PackFiles, RegExp][])
			assert.throws(() => readPack(files), why);
	});

	it("can't take over a server or a name that has one, and a broken one harms no other", () => {
		const said: string[] = [];
		const report = ({ message }: { message: string }) => void said.push(message);
		const row = (plugin: string, ...value: PackFiles[]) => ({ plugin, value });
		const table = [
			row("aaa.other", pack({}, { "mcp.json": servers(NOTION) }), { "plugin.json": "{" }, pack()),
			row("bbb.other", { "plugin.json": manifest({ service: "outlook" }, { name: "mails" }) }),
			{ plugin: "connections", value: PACKS },
		] as unknown as Parameters<typeof byHost>[0];
		const packs = byHost(table, { report } as Parameters<typeof byHost>[1], PACKS);
		assert.deepEqual(
			[...packs].map(([host, { name }]) => [host, name]),
			[
				["mcp.asana.com", "asana"],
				["mcp.cloudflare.com", "cloudflare"],
				["service entra", "entra"],
				["mcp.executor.sh", "executor"],
				["api.figma.com", "figma"],
				["pack figma", "figma"],
				["api.githubcopilot.com", "github"],
				["gitlab.com", "gitlab"],
				["gmailmcp.googleapis.com", "gmail"],
				["calendarmcp.googleapis.com", "google-calendar"],
				["chatmcp.googleapis.com", "google-chat"],
				["people.googleapis.com", "google-contacts"],
				["docsmcp.googleapis.com", "google-docs"],
				["drivemcp.googleapis.com", "google-drive"],
				["sheetsmcp.googleapis.com", "google-sheets"],
				["slidesmcp.googleapis.com", "google-slides"],
				["tasksmcp.googleapis.com", "google-tasks"],
				["pack gsales", "gsales"],
				["mcp.hubspot.com", "hubspot"],
				["api.linkedin.com", "linkedin"],
				["pack linkedin", "linkedin"],
				["mcp.notion.com", "notion"],
				["service onedrive", "onedrive"],
				["service outlook", "outlook"],
				["service outlook-calendar", "outlook-calendar"],
				["mcp.slack.com", "slack"],
				["api.x.com", "x"],
				["open.example.com", "notes"],
			],
		);
		assert.equal(said.length, 3);
		assert.match(said[2] ?? "", /"mails" is for a service that comes with Connections/);
		for (const service of ["outlook", "outlook-calendar", "onedrive", "entra"] as const)
			assert.equal(packForBuiltIn(packs, service)?.name, service);
		assert.equal(packForBuiltIn(packs, "gmail")?.name, "gmail");
	});

	it("only ever makes a rule stricter, and what it says counts for the mark", () => {
		const tools = [service("find"), service("list"), service("gone"), service("change", { reads: false })];
		const rules = { list: { rule: "ask" }, gone: { rule: "never" }, change: { title: { en: "Change" } } };
		const now = under(readPack(pack(rules)), tools);
		assert.deepEqual(
			now.map(({ name, reads }) => [name, reads]),
			[
				["find", true],
				["list", false],
				["change", false],
			],
		);
		assert.equal(now[0]!.mark, "m", "one the pack doesn't speak of stays as it was");
		const again = under(readPack(pack({ ...rules, change: { title: { en: "Look" } } })), tools);
		assert.equal(again[1]!.mark, now[1]!.mark);
		assert.notEqual(again[2]!.mark, now[2]!.mark);
		assert.deepEqual(under(undefined, tools), tools);
	});
});

describe("the card", () => {
	const args = { to: "a", items: [{ text: "x", "a.b": 1 }], other: true };
	const schema = {
		type: "object",
		properties: {
			to: { title: "Recipient\u202e", type: "string" },
			items: { type: "array", items: { $ref: "#/$defs/item" } },
			later: { title: "Not given" },
		},
		$defs: { item: { anyOf: [{ type: "null" }, { type: "object", properties: { text: { title: "Words" } } }] } },
	} as unknown as ServiceTool["inputSchema"];

	it("takes its words from the service where there is no pack", () => {
		const card = cardOf(NOTES, undefined, service("notes-create_pages", { inputSchema: schema }), args);
		assert.deepEqual([card.title, card.host, card.heading], ["Notes", "open.example.com", { en: "Create pages" }]);
		assert.deepEqual(card.fields, [
			{ path: "to", label: { en: "Recipient" } },
			{ path: "items.text", label: { en: "Words" } },
		]);
		const titled = cardOf(NOTES, undefined, service("x", { title: "Make a page" }), {});
		assert.deepEqual(titled.heading, { en: "Make a page" });
	});

	it("takes the pack's words first and leaves the service's for the rest", () => {
		const words = { en: "Lines", de: "Zeilen" };
		const file = pack({
			make: { title: { en: "Make" }, fields: [{ path: "items.text", label: words }, { path: "no" }] },
		});
		const card = cardOf(NOTES, readPack(file), service("make", { inputSchema: schema }), args);
		assert.deepEqual(card.heading, { en: "Make" });
		assert.deepEqual(card.fields, [
			{ path: "items.text", label: words },
			{ path: "to", label: { en: "Recipient" } },
		]);
	});

	it("shows what hides or turns text around", () => {
		assert.equal(visible("a\u202eb\u200bc\nd\u{e0041}"), "a⟨U+202E⟩b⟨U+200B⟩c\nd⟨U+E0041⟩");
		assert.equal(visible("Grüße 👩‍💻 שלום"), "Grüße 👩‍💻 שלום");
	});
});

describe("the view of a result", () => {
	const notion = PACKS.map(readPack).find(({ name }) => name === "notion")!;
	const asked = { service: "added-1", title: "Notion", url: NOTION };
	const text = (value: unknown) => ({ content: [{ type: "text", text: JSON.stringify(value) }] });

	it("links only to the service's own hosts", () => {
		const results = [
			{ title: "Plan", url: "https://www.notion.so/plan", type: "page" },
			{ title: "Mail", url: "https://mail.example.com/1", type: "page" },
			{ title: "Trick", url: "https://www.notion.so@evil.example/", type: "page" },
			{ title: "Script", url: "javascript:alert(1)" },
			{ title: "Plain", url: "http://www.notion.so/plan" },
		];
		const view = viewOf(asked, notion, "notion-search", text({ results }))!;
		assert.deepEqual(
			view.items.map(({ link }) => link),
			["https://www.notion.so/plan", undefined, undefined, undefined, undefined],
		);
		assert.deepEqual([view.view, view.host, view.count], ["list", "mcp.notion.com", 5]);
	});

	it("takes the page's text out of its wrapping, and says when it cuts", () => {
		const page = (content: string) => ({ title: "Plan", url: "https://www.notion.so/plan", text: content });
		const read = (content: string) => viewOf(asked, notion, "notion-fetch", text(page(content)))!;
		assert.equal(read("Here is\n<page>\n<content>\n# Goals\n</content>\n</page>").items[0]!.text, "# Goals");
		assert.equal(read("just text").items[0]!.text, "just text");
		assert.equal(read("just text").cut, false);
		assert.equal(read("x".repeat(30_000)).cut, true);
	});

	it("says nothing where there is no pack, an error, or an answer it doesn't know", () => {
		const results = [{ title: "Plan" }];
		assert.equal(viewOf(asked, undefined, "notion-search", text({ results })), undefined);
		assert.equal(viewOf(asked, notion, "made-up", text({ results })), undefined);
		assert.equal(viewOf(asked, notion, "notion-search", { ...text({ results }), isError: true }), undefined);
		assert.equal(viewOf(asked, notion, "notion-search", text({ hits: results })), undefined);
		assert.equal(viewOf(asked, notion, "notion-search", { content: [{ type: "text", text: "words" }] }), undefined);
		assert.equal(viewOf(asked, notion, "notion-search", text({ results: [] }))!.count, 0);
	});
});

describe("Cloudflare", () => {
	const cloudflare = PACKS.map(readPack).find(({ name }) => name === "cloudflare")!;
	const at = { title: "Cloudflare", url: "https://mcp.cloudflare.com/mcp" };

	it("never lets code run without a question, also if Cloudflare called it read-only one day", () => {
		const [run, docs] = under(cloudflare, [service("execute"), service("docs")]);
		assert.equal(run!.reads, false);
		assert.equal(docs!.reads, true);
		for (const rule of [undefined, "ask", "allow"] as const) {
			const rules: ToolRules = rule ? { c: { execute: { rule, mark: run!.mark } } } : {};
			assert.equal(decideTool(rules, "c", run!).rule, "ask");
		}
		assert.equal(decideTool({}, "c", docs!).rule, "ask", "and everything else asks at first");
	});

	it("asks for reading alone, and for no code, contents, logs or secrets", () => {
		const scopes = cloudflare.scopes!;
		assert.ok(scopes.length > 3);
		for (const scope of scopes) assert.match(scope, /^(offline_access|.*[:.](read|metadata_read))$/);
		for (const store of ["workers-scripts", "pages", "d1", "workers-r2", "workers-kv-storage"])
			assert.deepEqual(
				scopes.filter((scope) => scope.startsWith(`${store}.`)),
				[`${store}.metadata_read`],
			);
		assert.doesNotMatch(scopes.join(), /log|tail|secret|observability|billing/);
	});

	it("names the code and what it can do, and hides no field it doesn't know", () => {
		const args = { code: "async () => 1", account_id: "a", later: "x" };
		const card = cardOf(at, cloudflare, service("execute"), args);
		assert.match(card.heading.en, /Run code on your Cloudflare account/);
		assert.deepEqual(
			card.fields.map(({ as, path }) => [path, as]),
			[
				["account_id", undefined],
				["code", "code"],
			],
		);
		assert.match(card.facts![0]!.en, /change or delete anything/);
		assert.equal(card.facts![1]!.en, "13 characters");
		for (const words of [card.heading, ...card.facts!]) assert.ok(words.de);
	});
});

describe("Notion, on a real server", () => {
	let google: FakeGoogle;
	let web: FakeWeb;
	let t: TestServer;
	let owner: PagePerson;
	let place: WorkspaceId;
	let thing: ConnectionsId;
	const { as, edit, statusIs } = connecting(() => ({ google, owner, place, t, thing }));
	const { asked, chat, entriesOf, reading, says, told } = sessions(() => ({ owner, place, t }));
	const pages = [
		{ properties: { title: "Müller" }, content: "# Offen\n- Angebot" },
		{ properties: { title: "Huber" } },
	];
	const made = pages.map(({ properties }, at) => ({ id: `p${at}`, url: `https://www.notion.so/p${at}`, properties }));

	beforeEach(async () => {
		google = new FakeGoogle();
		google.install();
		web = new FakeWeb();
		web.tools = [tool("notion-create-pages"), tool("notion-search", { annotations: { readOnlyHint: true } })];
		web.results = { "notion-create-pages": { pages: made } };
		await web.install();
		t = await testServer({ plugins: [PRIMITIVES, ROOT, TEST_MODEL_PROVIDER] }, context);
		owner = await machineOwner(t, context);
		await t.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			place = await things.pi({}, ctx);
			const by = { kind: "person", person: owner.person } as const;
			thing = (
				await makeThing(things, ConnectionsKind, { workspace: place, name: "Connections", input: {}, by }, ctx)
			).thing;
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
	const add = async () => {
		const added = await as(owner, async (ctx) => (await (await edit(ctx)).look({ url: NOTION }, ctx)).added);
		await as(owner, async (ctx) => (await edit(ctx)).add(added, ctx));
		return statusIs(added.service, "connected");
	};
	const answer = (request: RequestId, change: (yes: Record<string, JsonValue>) => Record<string, JsonValue>) =>
		as(owner, async (ctx) => {
			const { rows } = await (await ctx.get(RequestInbox, {})).actionablePage({ limit: 10 }, ctx);
			const {
				host: _host,
				title: _title,
				...yes
			} = rows.find((row) => row.request === request)!.input as Record<string, JsonValue>;
			await (await ctx.get(Request, { request })).answer!({ answer: { yes: change(yes) } }, ctx);
			return yes as unknown as { readonly card: Card };
		});
	const create = (part: string, title: string) =>
		`return await tools.${part}__notion_create_pages({ account: ${JSON.stringify(title)}, pages: ${JSON.stringify(pages)} });`;
	const partOf = (one: { service: string; added?: { title: string } | undefined }) =>
		`mcp__${one
			.added!.title.toLowerCase()
			.replace(/[^a-z0-9]+/g, "_")
			.slice(0, 20)}_${one.service.slice(-4)}`;

	it("asks with the pack's words, shows the result in the chat, and keeps contents out of the log", async () => {
		const one = await add();
		assert.equal(one.pack?.name, "notion");
		assert.deepEqual([one.name, one.added?.title], ["Notion", "Notion"]);
		const session = await reading(create(partOf(one), one.name));
		const { card } = await answer(await asked(), (yes) => yes);
		assert.equal(card.heading.de, "Seiten in Notion anlegen");
		assert.equal(card.host, "mcp.notion.com");
		await told(session);
		const entries = await as(owner, (ctx) => entriesOf(session, ctx));
		const shown = entries.find(({ kind }) => kind === "wizards.connections.result") as unknown as { data: View };
		assert.deepEqual(
			shown.data.items.map(({ link, title }) => [title, link]),
			[
				["Müller", "https://www.notion.so/p0"],
				["Huber", "https://www.notion.so/p1"],
			],
		);
		const lines = await as(owner, async (ctx) =>
			until((await edit(ctx)).activity, (all) => all[0]?.outcome === "done", within("the log", ctx)),
		);
		assert.doesNotMatch(JSON.stringify(lines), /Müller|Offen|notion\.so/);
	});

	it("gives a new account the service's name, whatever the page called it", async () => {
		const { added } = await as(owner, async (ctx) => (await edit(ctx)).look({ url: NOTION }, ctx));
		await as(owner, async (ctx) => (await edit(ctx)).add({ ...added, title: "notion" }, ctx));
		const one = await statusIs(added.service, "connected");
		assert.deepEqual([one.name, one.added?.title], ["Notion", "Notion"]);
	});

	it("takes no yes to a call that was shown in other words", async () => {
		const one = await add();
		await reading(create(partOf(one), one.name));
		const other = { ...cardOf(NOTES, undefined, service("look"), {}) } as unknown as JsonValue;
		await assert.rejects(
			answer(await asked(), (yes) => ({ ...yes, card: other })),
			/another call/,
		);
		assert.equal(web.calls.length, 0);
	});

	it("gives agents the skill while the service can be used, and not without it", async () => {
		const READ = `return await tools.mcp__pi_connections__read_skill({ skill: "notion:notion-pages" });`;
		const without = await reading(READ);
		assert.doesNotMatch((await told(without)) ?? "", /Pages in Notion/);
		await add();
		const session = await chat(owner, true, READ);
		await says(owner, session);
		assert.match((await told(session)) ?? "", /Pages in Notion/);
	});
});

describe("Services that only take an app of one's own", () => {
	const packs = PACKS.map(readPack);
	const packOf = (wanted: string) => packs.find(({ name }) => name === wanted)!;

	it("fills in Slack's form with the address Pi comes back to and all it asks for", () => {
		const { app } = packOf("slack");
		const form = new URL(app!.console).searchParams.get("manifest_yaml")!;
		const listed = [...form.matchAll(/^ +- (.+)$/gm)].map(([, one]) => one);
		assert.deepEqual(listed, [RETURN_ADDRESS, ...app!.scopes]);
		assert.match(form, /^settings:\n {2}is_mcp_enabled: true$/m);
	});

	it("shows Slack, HubSpot and Asana among the services to add, each with its steps", () => {
		const shown = servicesOf(
			new Map(["slack", "hubspot", "asana"].map((name) => [packOf(name).hosts[0]!, packOf(name)])),
		);
		assert.deepEqual(
			shown.map(({ app, title }) => [title, app!.secret, app!.localhost ?? false]),
			[
				["Slack", "needed", false],
				["HubSpot", "needed", true],
				["Asana", "needed", true],
			],
		);
	});
});

describe("Executor", () => {
	const executor = PACKS.map(readPack).find(({ name }) => name === "executor")!;
	const at = { title: "Executor", url: executor.mcp };

	it("lets an app's own action have a rule, and never what reaches all of them", () => {
		const tools = ["linear_issues_list", "search", "call", "execute", "resume"].map((name) => service(name));
		assert.deepEqual(
			under(executor, tools).map(({ reads }) => reads),
			[true, true, false, false, false],
		);
	});

	it("keeps the way to every other tool when the apps have too many", () => {
		const many = Array.from({ length: 400 }, (_, at) => service(`app_tool_${at}`));
		const names = under(executor, [...many, service("search"), service("call")]).map(({ name }) => name);
		assert.equal(names.length, 300);
		assert.deepEqual(names.slice(-3), ["app_tool_297", "search", "call"]);
		assert.equal(under(undefined, many).length, 300);
	});

	it("shows which tool gets what, and that a rule in Pi doesn't hold there", () => {
		const args = { calls: { path: "tools.linear.issues.create", input: { title: "Fix it" } } };
		const card = cardOf(at, executor, service("call"), args);
		assert.deepEqual(
			card.fields.map(({ path }) => path),
			["calls.path", "calls.input"],
		);
		assert.match(card.facts![0]!.en, /also those you set to Never/);
		const run = cardOf(at, executor, service("execute"), { code: "return 1" });
		assert.equal(run.fields[0]!.as, "code");
		assert.match(run.facts![0]!.en, /every tool/);
	});

	it("says where to make an account, on the page to connect it", () => {
		const packs = new Map([["mcp.executor.sh", executor]]);
		assert.equal(packFor(packs, { url: "https://executor.sh/mcp" }), executor, "one connected at its other address");
		const [one] = servicesOf(packs);
		assert.equal(one!.signUp!.page, "https://app.executor.sh");
		assert.ok(one!.signUp!.line.de);
	});
});
