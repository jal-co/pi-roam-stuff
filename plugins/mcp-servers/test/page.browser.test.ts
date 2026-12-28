// The page in the coding app, in a browser, over MCP servers of the test's own.
// Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1.
import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { type Context, BACKGROUND_CONTEXT as context, type PluginName } from "@earendil-works/pi-roam/v1";
import { McpServerKind } from "@earendil-works/pi-roam/v1/mcp";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import { BROWSER_SKIP, openPage, owner, person, SHOTS, type TestServer } from "@earendil-works/pi-roam/v1/testing";
import { fakeExecutor, fakeMcp, signInMcp } from "./fake-mcp.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const PLUGINS = [at("../../primitives/"), at("../../pierre-theme/"), at("../")];
const SIZES = [
	{ width: 1280, height: 900, phone: false },
	{ width: 962, height: 676, phone: false },
	{ width: 390, height: 844, phone: true },
	{ width: 320, height: 640, phone: true },
];

/** Someone who sees Global and doesn't own the Pi. */
async function guest(server: TestServer, ctx: Context) {
	const pi = await server.host.root(async (root) => (await root.get(Things, {})).pi({}, root), ctx);
	return person(server, { name: "Guest", in: [pi], role: "viewer" }, ctx);
}

for (const colorScheme of ["dark", "light"] as const)
	for (const viewport of SIZES)
		it(`shows Pi's servers and Executor's apps at ${viewport.width}, ${colorScheme}`, { skip: BROWSER_SKIP, timeout: 60_000 }, async () => {
			const asked = { count: 0, fail: false };
			const docs = await fakeMcp([
				{ name: "search_docs", description: "Finds pages of the documentation." },
				{ name: "read_page", description: "Reads one page." },
			]);
			const servers = [docs, await signInMcp(), await fakeExecutor(asked)];
			const page = await openPage({ plugins: PLUGINS, as: owner, viewport, colorScheme }, context);
			const { browser, server } = page;
			const row = (id: string) => `document.querySelector('[data-mcp-row="${id}"]')`;
			const press = (selector: string) => browser.evaluate(`document.querySelector('${selector}').click()`);
			const fits = async () => assert.equal(await browser.evaluate(`document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll("[data-mcp-page] *")].every((each) => each.closest(".truncate") || each.getBoundingClientRect().right <= innerWidth + 0.5)`), true);
			const shot = (name: string) => browser.screenshot(join(SHOTS, `mcp-${name}-${viewport.width}-${colorScheme}.png`));
			try {
				const pi = await server.host.root(async (ctx) => {
					const things = await ctx.get(Things, {});
					const workspace = await things.pi({}, ctx);
					for (const [index, name] of ["docs", "calendar with a name far longer than anyone would think to give it", "executor"].entries())
						await makeThing(things, McpServerKind, { workspace, name, input: { transport: { kind: "http", url: servers[index]!.url } }, by: { kind: "plugin", plugin: "jalco.mcp" as PluginName } }, ctx);
					return workspace;
				}, context);
				await page.open(`/w/${pi}?app=pi.coding.app`);
				await browser.wait(`document.querySelector("[data-mcp-entry][href]") !== null`);
				await press("[data-mcp-entry]");
				await browser.wait(`${row("boards")} !== null`);
				await browser.wait(`${row("docs")}.textContent.includes("2 tools")`);
				await browser.wait(`document.querySelector('[data-mcp-list] [data-mcp-state="wait"]') !== null`);
				assert.match(await browser.evaluate<string>(`${row("boards")}.textContent`), /via Executor as Team workspace.*1,200\+ calls in 7 days.*45 tools.*Tools missing/);
				assert.match(await browser.evaluate<string>(`${row("mail")}.textContent`), /Needs sign-in/);
				assert.equal(await browser.evaluate(`[...document.querySelectorAll("[data-mcp-row]")].map((each) => each.dataset.mcpRow.slice(0, 8)).join()`), "boards,calendar,docs,executor,mail,maps,notes");
				assert.match(await browser.evaluate<string>(`${row("maps")}.textContent`), /No account/);
				const logo = `[...document.querySelectorAll('[data-mcp-row="boards"] img')].filter((each) => each.checkVisibility()).map((each) => atob(each.src.split(",")[1]).match(/fill="(\\w+)"/)[1]).join()`;
				assert.equal(await browser.evaluate(logo), colorScheme === "dark" ? "white" : "black");
				assert.equal(await browser.evaluate(`${row("docs")}.getBoundingClientRect().height - ${row("docs")}.querySelector("button").getBoundingClientRect().height < 2`), true);
				assert.equal(await browser.evaluate(`${row("executor")}.querySelector("img").naturalWidth`), 60);
				await fits();
				await shot("closed");

				await press('[data-mcp-row="boards"] button');
				await browser.wait(`document.querySelectorAll('[data-mcp-row="boards"] [data-mcp-tool]').length === 20`);
				await fits();
				await shot("open");
				await press("[data-mcp-all]");
				await browser.wait(`document.querySelectorAll('[data-mcp-row="boards"] [data-mcp-tool]').length === 45`);

				await browser.evaluate(`document.querySelector("[data-mcp-search]").focus()`);
				await browser.evaluate(`document.execCommand("insertText", false, "letter")`);
				await browser.wait(`document.querySelectorAll("[data-mcp-row]").length === 1 && document.querySelector('[data-mcp-tool="send"]') !== null`);
				await shot("search");
				await browser.evaluate(`document.execCommand("insertText", false, " zebra")`);
				await browser.wait(`document.querySelector("[data-mcp-row]") === null && document.querySelector("[data-mcp-page] [role=status]").checkVisibility()`);
				await press("[data-mcp-clear]");
				await browser.wait(`document.querySelectorAll("[data-mcp-row]").length === 7`);

				assert.equal(asked.count, 1);
				asked.fail = true;
				await press("[data-mcp-refresh]");
				await browser.wait(`document.querySelector("[data-mcp-list]").textContent.includes("Out of capacity.")`);
				assert.equal(await browser.evaluate(`${row("boards")} !== null`), true);
				assert.equal(asked.count, 2);
			} finally {
				await page.close(context);
				for (const each of servers) await each.close();
			}
		});

it("says so when there are no servers, and keeps Executor from who doesn't own the Pi", { skip: BROWSER_SKIP, timeout: 60_000 }, async () => {
	const asked = { count: 0 };
	const executor = await fakeExecutor(asked);
	const page = await openPage({ plugins: PLUGINS, as: guest, viewport: SIZES[0]! }, context);
	const { browser, server } = page;
	try {
		const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
		await page.open(`/w/${pi}?app=pi.coding.app`);
		await browser.wait(`document.querySelector("[data-mcp-entry][href]") !== null`);
		await browser.evaluate(`document.querySelector("[data-mcp-entry]").click()`);
		await browser.wait(`document.querySelector("[data-mcp-empty]") !== null`);
		await server.host.root(
			async (ctx) => makeThing(await ctx.get(Things, {}), McpServerKind, { workspace: pi, name: "executor", input: { transport: { kind: "http", url: executor.url } }, by: { kind: "plugin", plugin: "jalco.mcp" as PluginName } }, ctx),
			context,
		);
		await browser.wait(`document.querySelector('[data-mcp-row="executor"]')?.textContent.includes("6 tools")`);
		assert.equal(await browser.evaluate(`document.querySelector("[data-mcp-refresh]")`), null);
		assert.equal(asked.count, 0);
	} finally {
		await page.close(context);
		await executor.close();
	}
});
