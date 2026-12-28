// The page in a real browser on a Pi of its own: with nothing to say, with a lot, and what its links and its switch do.
// Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1; HOME_SHOTS: a folder for screenshots.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	BACKGROUND_CONTEXT as context,
	DefaultApp,
	sessionOf,
	until,
	uuidv7,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, ROOT_MAIN, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	BROWSER_SKIP,
	callAnswer,
	DESKTOP,
	ids,
	openPage,
	owner,
	PHONE,
	TEST_MODEL_PROVIDER,
	testModelProvider,
} from "@earendil-works/pi-roam/v1/testing";
import { fill } from "./world.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const SHOTS = process.env.HOME_SHOTS;
const HOME = "/?app=jalco.home-page.app";

type Page = Awaited<ReturnType<typeof openPage>>;
const text = (selector: string) => `(document.querySelector(${JSON.stringify(selector)})?.textContent ?? "")`;
const count = (selector: string) => `document.querySelectorAll(${JSON.stringify(selector)}).length`;

/** Every look: nothing may reach past the page's edge in any. */
async function looks({ browser }: Page, name: string) {
	for (const [size, viewport] of [
		["desktop", DESKTOP],
		["foldable", { ...DESKTOP, width: 962, height: 676 }],
		["phone", PHONE],
		["narrow", { ...PHONE, width: 320 }],
	] as const) {
		await browser.size(viewport);
		for (const scheme of ["light", "dark"] as const) {
			await browser.colorScheme(scheme);
			await browser.settled("[data-home-page] h1");
			assert.equal(
				await browser.evaluate(
					`[...document.querySelectorAll("[data-home-page] *")].filter((each) => each.getBoundingClientRect().right > innerWidth + 1).length`,
				),
				0,
				`${name} fits ${size}`,
			);
			if (SHOTS) await browser.screenshot(join(SHOTS, `${name}-${size}-${scheme}.png`));
		}
	}
	await browser.size(DESKTOP);
	await browser.colorScheme("light");
}

it("says all is calm, without the plugins it can read from", { skip: BROWSER_SKIP, timeout: 180_000 }, async () => {
	const page = await openPage({ plugins: [at("../../primitives/"), at("../")], as: owner, viewport: DESKTOP, colorScheme: "light" }, context);
	const { browser, server } = page;
	try {
		await page.open(HOME);
		await browser.wait(`${text("[data-home-summary]")} === "Nothing waits for you. No session is working."`);
		assert.match(await browser.evaluate(text("[data-home-page] h1")), /^Good (morning|afternoon|evening), /);
		const said = await browser.evaluate<string>(text("[data-home-page]"));
		assert.match(said, /All caught up/);
		assert.match(said, /Nothing is running/);
		assert.doesNotMatch(said, /%|\u00b7|Earlier/);
		await looks(page, "calm");

		// Start Pi here, for everyone, and back to Pi's own Home.
		const client = await server.client(page.as, context);
		const startsWith = (app: string) =>
			client.root(async (ctx) => until((await ctx.get(DefaultApp, {})).app, (now) => now === app, ctx), context);
		await startsWith("pi.home.app");
		await browser.click("[data-home-page] [role=switch]");
		await startsWith("jalco.home-page.app");
		await browser.wait(`document.querySelector("[role=switch]").getAttribute("aria-checked") === "true"`);
		await page.open("/");
		await browser.wait(`${count("[data-home-page]")} === 1`);
		await browser.click("[data-home-page] [role=switch]");
		await startsWith("pi.home.app");

		await browser.click("[data-home-new]");
		await browser.wait(`location.pathname.includes("~new") && document.querySelector("[data-composer]") !== null`);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(server.errors, []);
	} finally {
		await page.close(context);
	}
});

it("shows what waits, works and was", { skip: BROWSER_SKIP, timeout: 300_000 }, async () => {
	const page = await openPage(
		{
			plugins: [at("../../primitives/"),
				at("../"),
				at("../../command/"),
				at("../../jalco-sidebar/"),
				at("../../ask/"),
				at("../../pierre-theme/"),
				TEST_MODEL_PROVIDER,
			],
			as: owner,
			viewport: DESKTOP,
			colorScheme: "light",
		},
		context,
	);
	const { server, browser } = page;
	try {
		const { asked, working } = await fill(server, page.as);

		await page.open(HOME);
		await browser.wait(`${text("[data-home-summary]")} === "7 things wait for you. One session is working."`);
		assert.deepEqual(
			await browser.evaluate(`[...document.querySelectorAll("[data-home-wait]")].map((each) => each.dataset.homeWait)`),
			["asks", "stuck", "ready", "ready", "ready"],
		);
		assert.match(await browser.evaluate(text("[data-home-wait=asks]")), /Move the orders to the new schema.*Drop the old table\?/);
		await browser.wait(`${text("[data-home-working]")}.includes("Running a script in shop")`);
		assert.equal(await browser.evaluate(count("[data-home-earlier]")), 2);
		assert.doesNotMatch(await browser.evaluate(text("[data-home-page]")), /slow search|\u00b7/);
		await looks(page, "busy");

		// The rest is a press away, and each thing to press is big enough for a finger.
		await browser.size(PHONE);
		const small = `[...document.querySelectorAll("[data-home-page] :is(a, button)")].filter((each) => {
			const { height } = each.getBoundingClientRect();
			const more = Number.parseFloat(getComputedStyle(each, "::after").top) || 0;
			return height - 2 * more < 34;
		}).map((each) => each.textContent)`;
		assert.deepEqual(await browser.evaluate(small), []);
		if (SHOTS) {
			await browser.evaluate(`document.querySelector("[data-home-page]").scrollTo(0, 10000)`);
			await browser.screenshot(join(SHOTS, "busy-phone-end.png"));
		}
		await browser.size(DESKTOP);
		await browser.evaluate(`[...document.querySelectorAll("button")].find((each) => each.textContent === "Show all 7").click()`);
		await browser.wait(`${count("[data-home-wait]")} === 7`);
		assert.equal(await browser.evaluate(count("[data-home-page] b")), 0);
		if (SHOTS) await browser.screenshot(join(SHOTS, "busy-all.png"));

		// A row opens its own session.
		await browser.click("[data-home-wait=asks]");
		await browser.wait(`location.pathname.includes(${JSON.stringify(asked)})`);
		await page.open(HOME);
		await browser.click("[data-home-working]");
		await browser.wait(`location.pathname.includes(${JSON.stringify(working)})`);
		assert.deepEqual(browser.errors, []);
	} finally {
		await page.close(context);
	}
});

it("reads the sidebar's repositories", { skip: BROWSER_SKIP, timeout: 180_000 }, async () => {
	const home = await realpath(await mkdtemp(join(tmpdir(), "home-page-")));
	const shop = join(home, "shop");
	execFileSync("git", ["init", "-q", shop]);
	try {
		const page = await openPage(
			{ plugins: [at("../../primitives/"), at("../"), at("../../jalco-sidebar/"), TEST_MODEL_PROVIDER], as: owner, viewport: DESKTOP },
			context,
		);
		const { server, browser } = page;
		try {
			const by = { kind: "person", person: page.as.person } as const;
			const client = await server.client(page.as, context);
			const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
			const provider = await testModelProvider(
				server,
				{ workspace: pi, by: page.as, script: [callAnswer("codemode", { code: `return await tools.bash({ command: "git status" });` }), "Done."] },
				context,
			);
			const session = await server.host.root(async (ctx) => {
				const things = await ctx.get(Things, {});
				const project = await makeWorkspace(things, Project, { workspace: pi, name: "Footer project", input: { folder: ids.folder(shop) }, by }, ctx);
				const input = { model: { provider, model: ids.model("faux-1"), thinking: "off" as const } };
				return sessionOf((await makeWorkspace(things, SessionWorkspace, { workspace: project.workspace, name: "Tidy the footer", input, by }, ctx)).workspace);
			}, context);
			await client.root(async (ctx) => {
				const feed = await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN });
				await withTicks(feed, "send")!.submit({ parts: ["go"], whenBusy: "steer", requestId: uuidv7() }, ctx);
			}, context);
			await page.open(HOME);
			await browser.wait(
				`[...document.querySelectorAll("[data-home-wait], [data-home-earlier]")].some((each) => /Tidy the footer.*shop/.test(each.textContent))`,
			);
			assert.deepEqual(browser.errors, []);
		} finally {
			await page.close(context);
		}
	} finally {
		await rm(home, { recursive: true, force: true });
	}
});
