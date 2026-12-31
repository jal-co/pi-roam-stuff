// The page on a real server: its row in the sidebar, the list beside what is open, and one of the two on a narrow page.
import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { type Ctx, BACKGROUND_CONTEXT as context, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { owner as machineOwner, openPage, TEST_MODEL_PROVIDER } from "@earendil-works/pi-roam/v1/testing";
import { BEARER } from "../added.ts";
import { Mine } from "../contract.ts";
import type { ServiceId } from "../services.ts";
import { addressOf } from "./address.ts";
import { FakeWeb } from "./fake-web.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const PRIMITIVES = fileURLToPath(new URL("../../primitives/", import.meta.url));
const TITLE = "A very long name of a service <b>nobody</b> would give one";
const ENTRY = "document.querySelector('[data-connections-entry]')";
/** Which of the two columns shows, and whether anything sticks out of the window. */
const SHOWN = `(() => {
	const [list, detail] = document.querySelector("[data-connections-page]").firstElementChild.children;
	const seen = (one) => one.getClientRects().length > 0;
	return { list: seen(list), detail: seen(detail), wide: document.documentElement.scrollWidth > innerWidth };
})()`;

it("opens from the sidebar, and shows the list beside an account or alone", async () => {
	const web = new FakeWeb();
	await web.install();
	const page = await openPage(
		{
			plugins: [PRIMITIVES, ROOT, TEST_MODEL_PROVIDER],
			as: machineOwner,
			viewport: { width: 1280, height: 900, phone: false },
			allowWarnings: "the service it can't reach",
		},
		context,
	);
	try {
		const { as: owner, browser, server } = page;
		await (await server.client(owner, context)).root(async (ctx: Ctx<PiRoamPrincipal>) => {
			const service = "added-long" as ServiceId;
			const url = "https://diary.invalid/mcp";
			const mine = await ctx.get(Mine, {});
			await mine.add({ service, title: TITLE, url, from: "", signIn: "none", header: BEARER }, ctx);
		}, context);
		await page.open("/?app=pi.coding.app");
		await browser.wait(`Boolean(${ENTRY}?.getAttribute("href"))`);
		await browser.evaluate(`${ENTRY}.click()`);
		await browser.wait(`document.querySelector("[data-connections-page] nav")?.innerText.includes("nobody")`);
		assert.equal(await browser.evaluate(`${ENTRY}.getAttribute("aria-current")`), "page");
		assert.deepEqual(await browser.evaluate(SHOWN), { list: true, detail: true, wide: false });

		await browser.size({ width: 320, height: 640, phone: true });
		await page.open(await addressOf(server, owner));
		await browser.wait(`Boolean(document.querySelector("[data-connections-page] li[data-service] a[href]"))`);
		assert.deepEqual(await browser.evaluate(SHOWN), { list: true, detail: false, wide: false });
		await browser.evaluate(`document.querySelector("[data-connections-page] li[data-service] a").click()`);
		await browser.wait(`document.body.innerText.includes("Your accounts")`);
		assert.deepEqual(await browser.evaluate(SHOWN), { list: false, detail: true, wide: false });
		await browser.evaluate("history.back()");
		await browser.wait(`${SHOWN}.list`);
	} finally {
		await page.close(context);
		web.uninstall();
	}
});
