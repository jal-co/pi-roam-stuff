// The dots at the end of the rows, in a real browser. Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1; SIDEBAR_SHOTS: a
// folder for screenshots.
import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, sessionOf, uuidv7, withTicks } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, ROOT_MAIN, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, DESKTOP, ids, openPage, owner, PHONE, TEST_MODEL_PROVIDER, testModelProvider } from "@earendil-works/pi-roam/v1/testing";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const SHOTS = process.env.SIDEBAR_SHOTS;

it("marks where each session stands with a dot, and says it in words", { skip: BROWSER_SKIP, timeout: 180_000 }, async () => {
	const plugins = [at("../../primitives/"), at("../"), at("../../pierre-theme/"), TEST_MODEL_PROVIDER];
	const page = await openPage({ plugins, as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser, server } = page;
	const shot = async (name: string) => SHOTS && (await browser.screenshot(join(SHOTS, `${name}.png`)));
	try {
		const by = { kind: "person", person: page.as.person } as const;
		const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
		const provider = await testModelProvider(server, { workspace: pi, by: page.as, script: ["Done.", "Done."] }, context);
		const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
		const make = (name: string) =>
			server.host.root(async (ctx) => (await makeWorkspace(await ctx.get(Things, {}), SessionWorkspace, { workspace: pi, name, input: { model }, by }, ctx)).workspace, context);
		const idle = await make("Compare two payment providers");
		const answered = await make("Plan the spring sale");
		const stuck = await make("Move the shop to the new server");
		const ready = await make("Tidy the footer of every page in the shop");
		const client = await server.client(page.as, context);
		const send = () =>
			client.root(async (ctx) => {
				const conversation = await ctx.get(AgentConversation, { session: sessionOf(answered), conversation: ROOT_MAIN });
				await withTicks(conversation, "send")!.submit({ parts: ["go"], whenBusy: "steer", requestId: uuidv7() }, ctx);
			}, context);

		// An answer is new only after one that was seen.
		await send();
		await page.open(`/w/${pi}/${answered}?app=pi.coding.app`);
		await browser.wait(`document.body.textContent.includes("Done.")`);
		await new Promise((done) => setTimeout(done, 1500));
		await page.open(`/w/${pi}/${idle}?app=pi.coding.app`);
		await send();
		const row = (id: string) => `document.querySelector('[data-threads-row="${id}"]')`;
		const state = (id: string) => `${row(id)}?.querySelector("[data-threads-state]")?.dataset.threadsState`;
		await browser.wait(`${state(answered)} === "done"`);
		// What Command says of its tasks.
		await browser.evaluate(`document.documentElement.setAttribute("data-rail-reported", "${ready}:ready ${stuck}:stuck ${answered}:ready")`);
		await browser.wait(`${state(ready)} === "ready" && ${state(stuck)} === "stuck" && ${state(answered)} === "ready"`);
		await browser.evaluate(`document.documentElement.setAttribute("data-rail-reported", "${ready}:ready ${stuck}:stuck")`);
		await browser.wait(`${state(answered)} === "done"`);
		assert.equal(await browser.evaluate(`${state(idle)} === undefined`), true);
		assert.equal(await browser.evaluate(`${row(ready)}.querySelector('[role="img"]').getAttribute("aria-label")`), "Ready");
		const colours = `new Set([${[ready, stuck, answered].map((id) => `getComputedStyle(${row(id)}.querySelector("[data-threads-state] > span")).backgroundColor`).join()}]).size`;
		assert.equal(await browser.evaluate(colours), 3);
		await shot("dots");

		await browser.evaluate(`${row(ready)}.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", movementX: 9 }))`);
		await browser.wait(`document.querySelector("[data-threads-card]")?.textContent.includes("Ready")`);
		await browser.settled("[data-threads-card]");
		await shot("dots-card");
		await browser.evaluate(`dispatchEvent(new Event("scroll"))`);
		await browser.wait(`document.querySelector("[data-threads-card]") === null`);

		// The same, from the row's menu, clear of the edge and of its Close.
		const details = `document.querySelector("[data-primitive=dialog-content]")`;
		// Shown only under a pointer, and one that isn't shown takes no focus.
		await browser.evaluate(`(() => { const more = document.querySelector('button[aria-label="Actions for Tidy the footer of every page in the shop"]'); more.style.visibility = "visible"; more.focus(); })()`);
		await browser.enter();
		const item = `[...document.querySelectorAll("[role=menuitem]")].find((each) => each.textContent.startsWith("Details"))`;
		await browser.wait(`${item} !== undefined`);
		await browser.evaluate(`${item}.click()`);
		await browser.wait(`${details} !== null`);
		await browser.settled("[data-primitive=dialog-content]");
		await shot("details");
		const title = `${details}.querySelector("[data-primitive=dialog-title]")`;
		assert.equal(await browser.evaluate(`${title}.textContent`), "Tidy the footer of every page in the shop");
		assert.equal(await browser.evaluate(`${title}.getBoundingClientRect().top - ${details}.getBoundingClientRect().top >= 12`), true);
		assert.equal(await browser.evaluate(`(() => { const words = document.createRange(); words.selectNodeContents(${title}); return words.getBoundingClientRect().right <= document.querySelector("[data-primitive=dialog-corner]").getBoundingClientRect().left; })()`), true);
		await browser.evaluate(`document.querySelector("[data-primitive=dialog-corner]").querySelector("button").click()`);
		await browser.wait(`${details} === null`);
		await browser.size({ ...PHONE, width: 390 });
		await browser.evaluate(`document.querySelector('[data-coding-rail-open], button[aria-label*="idebar"], button[aria-label*="ession"]')?.click()`);
		await browser.wait(`${row(ready)}?.getBoundingClientRect().left >= 0`);
		await new Promise((done) => setTimeout(done, 600));
		await shot("dots-390");
	} finally {
		await page.close(context);
	}
});
