// Back in a real browser: it closes the board's dialog and keeps the board; a row's menu opens its link without a
// reload. Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1.
import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, DESKTOP, ids, openPage, owner, TEST_MODEL_PROVIDER, testModelProvider } from "@earendil-works/pi-roam/v1/testing";

it("closes a dialog on Back and follows a row's menu in place", { skip: BROWSER_SKIP, timeout: 90_000 }, async () => {
	const page = await openPage({ plugins: [fileURLToPath(new URL("../../primitives/", import.meta.url)), fileURLToPath(new URL("../", import.meta.url)), TEST_MODEL_PROVIDER], as: owner, viewport: DESKTOP }, context);
	const { server, browser, as } = page;
	try {
		const by = { kind: "person", person: as.person } as const;
		const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
		const provider = await testModelProvider(server, { workspace: pi, by: as }, context);
		const input = { model: { provider, model: ids.model("faux-1"), thinking: "off" } } as const;
		await server.host.root(async (ctx) => makeWorkspace(await ctx.get(Things, {}), SessionWorkspace, { workspace: pi, name: "Fix the login", input, by }, ctx), context);

		await page.open(`/w/${pi}?app=pi.coding.app`);
		const link = `[...document.querySelectorAll("[data-coding-rail] a")].find((each) => each.textContent.startsWith("Board"))`;
		await browser.wait(`${link} !== undefined`);
		await browser.evaluate(`${link}.click()`);
		const button = (words: string) => `[...document.querySelectorAll("[data-ui=command] button")].find((each) => each.textContent.startsWith("${words}"))`;
		const dialog = (title: string) => `document.querySelector("[role=dialog]")?.textContent.startsWith("${title}") === true`;
		await browser.wait(`${button("New task")}?.disabled === false`);
		const board = (await browser.evaluate("location.pathname")) as string;

		await browser.evaluate(`${button("New task")}.focus(), ${button("New task")}.click()`);
		await browser.wait(dialog("New task"));
		await browser.evaluate("history.back()");
		await browser.wait(`document.querySelector("[role=dialog]") === null`);
		assert.equal(await browser.evaluate("location.pathname"), board, "Back closes the dialog alone");
		await browser.wait(`document.activeElement === ${button("New task")}`);

		// One dialog after another is still one step back.
		await browser.evaluate(`${button("New task")}.click()`);
		await browser.wait(dialog("New task"));
		await browser.type("[role=dialog] textarea", "Fix the cart");
		await browser.enter();
		await browser.wait(dialog("Launch a task"));
		await browser.evaluate("history.back()");
		await browser.wait(`document.querySelector("[role=dialog]") === null`);
		assert.equal(await browser.evaluate("location.pathname"), board);

		const tab = `[...document.querySelectorAll("[data-ui=command] [role=tab]")].find((each) => each.textContent.startsWith("Tasks"))`;
		await browser.evaluate(`${tab}.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }))`);
		const more = `document.querySelector("[data-ui=command] [aria-label='More for Fix the login']")`;
		await browser.wait(`${more} !== null`);
		await browser.evaluate(`window.sameDocument = true; ${more}.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, pointerType: "mouse" }))`);
		await browser.wait(`document.querySelector("[role=menuitem]") !== null`);
		await browser.evaluate(`document.querySelector("[role=menuitem]").click()`);
		await browser.wait(`location.pathname !== ${JSON.stringify(board)}`);
		assert.equal(await browser.evaluate("window.sameDocument"), true, "the page isn't loaded again");
	} finally {
		await page.close(context);
	}
});
