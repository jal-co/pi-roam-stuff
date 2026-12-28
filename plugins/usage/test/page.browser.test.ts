// The page in the coding app, in a browser, with Subscriptions' accounts on it.
// Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1.
import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { ServerRuntime, Things } from "@earendil-works/pi-roam/v1/server";
import { BROWSER_SKIP, DESKTOP, openPage, owner } from "@earendil-works/pi-roam/v1/testing";
import { DAY_MS } from "../contract.ts";
import { LocalUsageStore } from "../store.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

for (const plans of [true, false])
	it(`opens beside the sidebar and shows the counts, ${plans ? "above the plans" : "alone without Subscriptions"}`, { skip: BROWSER_SKIP, timeout: 180_000 }, async () => {
		const plugins = [at("../../primitives/"), ...(plans ? [at("../../subscriptions/")] : []), at("../")];
		const page = await openPage({ plugins, as: owner, viewport: DESKTOP }, context);
		try {
			const { browser, server } = page;
			const { dataDir } = (await server.host.registry(ServerRuntime, context)).value;
			const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
			await page.open(`/w/${pi}?app=pi.coding.app`);
			await browser.wait(`document.querySelector("[data-usage-entry][href]") !== null`);
			await browser.evaluate(`document.querySelector("[data-usage-entry]").click()`);
			await browser.wait(`document.querySelector("[data-usage-empty]") !== null`);
			const count = (id: string, model: string, input: number, now: number) =>
				store.ingestCounters("test", [{ id, provider: "anthropic", model, usage: { input, output: 1_000, cache_read: 0, cache_write: 0, total: input + 1_000, cost: 0.2 } }], { now });
			const store = new LocalUsageStore(join(dataDir, "usage", "ledger.sqlite"));
			count("a", "sonnet", 99_000, Date.now());
			count("b", "haiku", 49_000, Date.now() - 10 * DAY_MS);
			store.close();
			await browser.evaluate(`document.querySelector("[data-usage-refresh]").click()`);
			const total = `document.querySelector("[data-usage-total]")?.textContent`;
			await browser.wait(`${total} === "100K"`);
			assert.equal(await browser.evaluate(`document.querySelectorAll('[data-usage-section="tokens"] [data-usage-day]').length`), 7);
			assert.equal(await browser.evaluate(`document.querySelector("[data-usage-entry]").getAttribute("aria-current")`), "page");
			assert.equal(await browser.evaluate(`document.querySelectorAll("[data-usage-page] [data-subscriptions-accounts]").length`), plans ? 1 : 0);
			if (plans)
				assert.equal(await browser.evaluate(`document.querySelector("[data-usage-counted]").getBoundingClientRect().bottom <= document.querySelector("[data-subscriptions-accounts]").getBoundingClientRect().top`), true);
			const tab = `document.querySelector('[data-usage-window="30"]')`;
			await browser.evaluate(`${tab}.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }))`);
			await browser.wait(`${total} === "150K"`);
			assert.equal(await browser.evaluate(`document.querySelector('[data-usage-fact="Per active day"] dd').textContent`), "75K");
			const day = `document.querySelector('[data-usage-section="tokens"] [data-usage-day]:last-of-type')`;
			await browser.evaluate(`${day}.click()`);
			await browser.wait(`${total} === "100K"`);
			await browser.evaluate(`document.querySelector('[data-usage-metric="cost"]').dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }))`);
			await browser.wait(`${total} === "$0.20"`);
			assert.match(await browser.evaluate<string>(`document.querySelector('[data-usage-route$="haiku"]').textContent`), /50%/);
			await browser.wait(`document.querySelector("[data-usage-provider]").textContent.includes("$0.20")`);
			const unpainted = `[...document.querySelectorAll("[data-usage-part], [data-usage-counted] [style*=background]")].filter((each) => getComputedStyle(each).backgroundColor === "rgba(0, 0, 0, 0)").length`;
			assert.equal(await browser.evaluate(unpainted), 0);
			const rows = `[...document.querySelectorAll("[data-coding-rail] a")].filter((each) => each.checkVisibility() && each.textContent.trim() === "Usage").length`;
			assert.equal(await browser.evaluate(rows), 1);
		} finally {
			await page.close(context);
		}
	});
