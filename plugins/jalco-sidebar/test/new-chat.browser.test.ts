// Starting a chat from the sidebar in a real browser, on a Pi of its own: in a repository, and with no project.
// Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1; SIDEBAR_SHOTS: a folder for screenshots.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	BACKGROUND_CONTEXT as context,
	idOf,
	sessionOf,
	ThingsList,
	until,
	uuidv7,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { AgentConversation, AgentKind, ROOT_MAIN, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	BROWSER_SKIP,
	DESKTOP,
	ids,
	openPage,
	owner,
	PHONE,
	TEST_MODEL_PROVIDER,
	testModelProvider,
} from "@earendil-works/pi-roam/v1/testing";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const SHOTS = process.env.SIDEBAR_SHOTS;
const PLUGINS = [at("../../primitives/"), at("../"), TEST_MODEL_PROVIDER];
const git = (...args: readonly string[]) => execFileSync("git", args, { stdio: "ignore" });

/** Two repositories with chats in them, one worked in by a worktree alone, and chats in none. */
async function world(home: string) {
	const page = await openPage({ plugins: PLUGINS, as: owner, viewport: DESKTOP, colorScheme: "light" }, context);
	const { server } = page;
	const shop = join(home, "shop");
	const docs = join(home, "docs-site-with-a-name-that-is-far-too-long-for-the-rail");
	for (const repo of [shop, docs]) {
		git("init", "-q", repo);
		git("-C", repo, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "--allow-empty", "-m", "one");
	}
	const tree = join(home, "trees", "footer");
	git("-C", shop, "worktree", "add", "-q", tree, "-b", "footer");
	const by = { kind: "person", person: page.as.person } as const;
	const client = await server.client(page.as, context);
	const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
	const machine = await server.host.root(async (ctx) => (await ctx.get(OneThing, { kind: ThisDevice.name })).thing.value, context);
	const provider = await testModelProvider(
		server,
		{ workspace: pi, by: page.as, script: Array.from({ length: 20 }, () => "Done.") },
		context,
	);
	const chat = async (name: string, folder?: string) => {
		const session = await server.host.root(async (ctx) => {
			const model = { provider, model: ids.model("faux-1"), thinking: "off" as const };
			const location = folder === undefined ? {} : { location: { kind: "folder", location: { machine, folder } } };
			const input = { model, ...location } as never;
			return sessionOf((await makeWorkspace(await ctx.get(Things, {}), SessionWorkspace, { workspace: pi, name, input, by }, ctx)).workspace);
		}, context);
		await client.root(async (ctx) => {
			const conversation = await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN });
			await withTicks(conversation, "send")!.submit({ parts: ["go"], whenBusy: "steer", requestId: uuidv7() }, ctx);
		}, context);
		return session;
	};
	await chat("Tidy the footer", tree);
	await chat("Write the install guide", docs);
	await chat("Plan the spring sale");
	await chat("Compare two payment providers");
	/** The folder a session's agent works in. */
	const folderOf = (session: string) =>
		client.root(async (ctx) => {
			const workspace = session as WorkspaceId;
			const things = await ctx.get(ThingsList, { workspace, kind: AgentKind.name, from: "" });
			const { rows } = await until(things.list, (list) => list.rows.length > 0, ctx);
			const agent = await ctx.get(AgentKind.contract, { workspace, thing: idOf(AgentKind, rows[0]!)! });
			return (await until(agent.location, (location) => location !== null, ctx))?.folder;
		}, context);
	return { ...page, home, shop, tree, folderOf };
}

/** A phone's rail is in a drawer, there but out of view while closed. */
const RAIL_SHOWS = `(document.querySelector("[data-coding-rail]")?.getBoundingClientRect().right ?? 0) > 0`;

const STILL = "document.getAnimations().every((each) => each.playState !== 'running' || each.effect.getComputedTiming().iterations === Infinity)";

const group = (name: string) =>
	`[...document.querySelectorAll("[data-threads-group=repo]")].find((each) => each.textContent.includes(${JSON.stringify(name)}))`;

async function withWorld(use: (page: Awaited<ReturnType<typeof world>>) => Promise<void>) {
	const home = await realpath(await mkdtemp(join(tmpdir(), "sidebar-")));
	try {
		const page = await world(home);
		try {
			await page.open(`/?app=${CodingApp}`);
			await page.browser.wait(`${group("shop")}?.textContent.includes("Tidy the footer")`);
			await page.browser.wait(`${group("docs-site")}?.textContent.includes("install guide")`);
			await use(page);
		} finally {
			await page.close(context);
		}
	} finally {
		await rm(home, { recursive: true, force: true });
	}
}

it("looks right at every size", { skip: BROWSER_SKIP, timeout: 300_000 }, async () => {
	await withWorld(async ({ browser }) => {
		if (SHOTS) await mkdir(SHOTS, { recursive: true });
		for (const [size, viewport] of [
			["desktop", DESKTOP],
			["foldable", { ...DESKTOP, width: 962, height: 676 }],
			["phone", PHONE],
			["narrow", { ...PHONE, width: 320 }],
		] as const) {
			await browser.size(viewport);
			if (viewport.phone && !(await browser.evaluate(RAIL_SHOWS)))
				await browser.click("[data-coding-rail-open]");
			for (const scheme of ["light", "dark"] as const) {
				await browser.colorScheme(scheme);
				await browser.wait(RAIL_SHOWS);
				await browser.wait(STILL);
				assert.ok((await browser.evaluate<number>(OFF_CENTRE)) < 1, size);
				assert.ok((await browser.evaluate<number>(HEADING_OFF)) < 1, `${size} heading`);
				if (SHOTS) await browser.screenshot(join(SHOTS, `${size}-${scheme}.png`));
			}
		}
	});
});

/** The middle of the + against the middle of its row's button. */
const OFF_CENTRE = `Math.max(...[...document.querySelectorAll("[data-threads-new]")].map((plus) => {
	const middle = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; };
	return Math.abs(middle(plus) - middle(plus.closest("[data-threads-group]").querySelector("button")));
}))`;

const HEADING_OFF = `(() => {
	const middle = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; };
	const plus = document.querySelector("[data-threads-add]");
	return Math.abs(middle(plus) - middle(plus.parentElement.firstElementChild));
})()`;

const press = (name: string) => `(${group(name)}).querySelector("[data-threads-new]").click()`;
const rows = (name: string) => `(${group(name)}).querySelectorAll("[data-threads-row]").length`;

it("starts a chat in a repository's main checkout, and opens an unused one again", { skip: BROWSER_SKIP, timeout: 60_000 }, async () => {
	await withWorld(async ({ browser, server, shop, folderOf }) => {
		await browser.evaluate(press("shop"));
		await browser.wait(`${rows("shop")} === 2 && document.querySelector("[data-composer]") !== null`);
		const made = await browser.evaluate<string>(`[...(${group("shop")}).querySelectorAll("[data-threads-row]")].find((row) => row.textContent.includes("New chat")).dataset.threadsRow`);
		await browser.wait(`location.href.includes(${JSON.stringify(made)})`);
		assert.equal(await folderOf(made), shop);

		await browser.evaluate(press("No project"));
		await browser.wait(`location.pathname.includes("~new")`);
		await browser.evaluate(press("shop"));
		await browser.wait(`location.href.includes(${JSON.stringify(made)})`);
		assert.equal(await browser.evaluate(rows("shop")), 2);
		if (SHOTS) await browser.screenshot(join(SHOTS, "started.png"));

		await browser.wait(`document.querySelector("[data-composer] [contenteditable=true], [data-composer] textarea") !== null`);
		await browser.type("[data-composer] [contenteditable=true], [data-composer] textarea", "Paint the door");
		await browser.enter();
		await browser.wait(`(${group("shop")}).textContent.includes("Paint the door")`);
		await browser.evaluate(press("shop"));
		await browser.wait(`${rows("shop")} === 3`);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(server.errors, []);
	});
});

it("says so when a repository's checkout is gone", { skip: BROWSER_SKIP, timeout: 60_000 }, async () => {
	await withWorld(async ({ browser, shop, tree }) => {
		await rm(tree, { recursive: true });
		await rm(shop, { recursive: true });
		await browser.evaluate(press("shop"));
		await browser.wait(`(${group("shop")}).textContent.includes("Couldn't find shop")`);
		if (SHOTS) await browser.screenshot(join(SHOTS, "gone.png"));
		assert.equal(await browser.evaluate(rows("shop")), 1);
		await browser.evaluate(`(${group("docs-site")}).querySelector("button").click()`);
		await browser.wait(`!(${group("shop")}).textContent.includes("Couldn't find shop")`);
	});
});

it("keeps the + of No project while it has no chats, and works from the keyboard", { skip: BROWSER_SKIP, timeout: 60_000 }, async () => {
	const page = await openPage({ plugins: PLUGINS, as: owner, viewport: { ...PHONE, width: 320 } }, context);
	try {
		const { browser } = page;
		await page.open(`/?app=${CodingApp}`);
		await browser.click("[data-coding-rail-open]");
		await browser.wait(`${group("No project")} !== undefined`);
		await browser.wait(STILL);
		if (SHOTS) await browser.screenshot(join(SHOTS, "empty.png"));
		await browser.evaluate(`(${group("No project")}).querySelector("[data-threads-new]").focus()`);
		assert.equal(await browser.evaluate("document.activeElement.ariaLabel"), "New chat with no project");
		await browser.enter();
		await browser.wait(`location.pathname.includes("~new")`);
		assert.equal(await browser.evaluate("document.documentElement.scrollWidth > innerWidth"), false);
	} finally {
		await page.close(context);
	}
});

for (const [size, viewport] of [["desktop", DESKTOP], ["narrow", { ...PHONE, width: 320 }]] as const) {
	it(`adds a project, keeps it with no chats, and removes it (${size})`, { skip: BROWSER_SKIP, timeout: 60_000 }, async () => {
		await withWorld(async ({ browser, server, home, folderOf }) => {
			const tools = join(home, "tools");
			git("init", "-q", tools);
			await mkdir(join(tools, "src"));
			await mkdir(join(home, "notes"));
			await browser.size(viewport);
			const showRail = async () => {
				if (!(await browser.evaluate(RAIL_SHOWS))) await browser.click("[data-coding-rail-open]");
				await browser.wait(RAIL_SHOWS);
				await browser.wait(STILL);
			};
			const shot = async (name: string) => {
				if (!SHOTS) return;
				await browser.wait(STILL);
				await browser.screenshot(join(SHOTS, `${name}-${size}.png`));
			};
			const add = async (folder: string) => {
				await showRail();
				await browser.settled("[data-threads-add]");
				await browser.click("[data-threads-add]");
				await browser.wait(`document.querySelector("[data-command-menu] input") !== null`);
				assert.equal(await browser.evaluate(`document.querySelector("[data-coding-rail] [role=alert]")`), null);
				await shot("picker");
				await browser.type("[data-command-menu] input", folder);
				await browser.wait(`document.querySelector("[data-command-menu] [data-command-row]")?.textContent.includes("Use ")`);
				await browser.enter();
				await browser.wait(`document.querySelector("[data-command-menu]") === null`);
			};
			await add(join(home, "notes"));
			await browser.wait(`document.querySelector("[data-coding-rail]").textContent.includes("No Git repository in")`);
			await shot("not-repository");
			const error = `document.querySelector("[data-coding-rail] [role=alert]")`;
			await browser.click("[data-threads-dismiss]");
			await browser.wait(`${error} === null`);
			await add(join(home, "notes"));
			await browser.wait(`${error} !== null`);
			await showRail();
			await browser.evaluate(`(${group("shop")}).querySelector("button").click()`);
			await browser.wait(`${error} === null`);
			await add(join(home, "notes"));
			await browser.wait(`${error} !== null`);
			await add(join(tools, "src"));
			await browser.wait(`${group("tools")}?.textContent.includes("No chats.")`);
			await showRail();
			await shot("added");
			await browser.evaluate("location.reload()");
			await browser.wait(`${group("tools")}?.textContent.includes("No chats.") && ${group("shop")} !== undefined`);
			await showRail();
			await browser.evaluate(`(${group("tools")}).querySelector("[data-threads-remove]").click()`);
			await browser.wait(`${group("tools")} === undefined`);
			await add(tools);
			await browser.wait(`${group("tools")} !== undefined`);
			await browser.evaluate(press("tools"));
			await browser.wait(`${rows("tools")} === 1`);
			const made = await browser.evaluate<string>(`(${group("tools")}).querySelector("[data-threads-row]").dataset.threadsRow`);
			assert.equal(await folderOf(made), tools);
			assert.equal(await browser.evaluate(`(${group("tools")}).querySelector("[data-threads-remove]")`), null);
			assert.deepEqual(browser.errors, []);
			assert.deepEqual(server.errors, []);
		});
	});
}
