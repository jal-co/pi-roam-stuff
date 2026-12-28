// The Secrets page in the coding app, in a browser: Roam Secrets' own entry gives way to this one.
// Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { BROWSER_SKIP, DESKTOP, openPage, owner } from "@earendil-works/pi-roam/v1/testing";
import { fakeOp, VALUE } from "./fake-op.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

it("lists items without a value, lets one through, and is the only page of secrets", { skip: BROWSER_SKIP, timeout: 180_000 }, async () => {
	const folder = await mkdtemp(join(tmpdir(), "onepassword-page-"));
	const { ONEPASSWORD_OP, OP_SERVICE_ACCOUNT_TOKEN } = process.env;
	process.env.ONEPASSWORD_OP = await fakeOp(folder);
	process.env.OP_SERVICE_ACCOUNT_TOKEN = "good";
	const page = await openPage({ plugins: [at("../../primitives/"), at("../../roam-secrets/"), at("../")], as: owner, viewport: DESKTOP }, context);
	try {
		const { browser, server } = page;
		const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
		await page.open(`/w/${pi}?app=pi.coding.app`);
		await browser.wait(`document.querySelector("[data-secrets-entry][href]") !== null`);
		const entries = `[...document.querySelectorAll("[data-coding-rail] button, [data-coding-rail] a")].filter((each) => each.checkVisibility()).map((each) => each.textContent.trim()).filter((text) => /secret/i.test(text)).join()`;
		assert.equal(await browser.evaluate(entries), "Secrets");
		await browser.evaluate(`document.querySelector("[data-secrets-entry]").click()`);
		await browser.wait(`document.querySelectorAll("[data-secret-item]").length === 5`);
		// Beside the sidebar, whose entry is marked; the tree adds no row of its own that shows.
		assert.equal(await browser.evaluate(`document.querySelector("[data-secrets-entry]").getAttribute("aria-current")`), "page");
		assert.equal(await browser.evaluate(entries), "Secrets");
		assert.ok(!((await browser.evaluate("document.documentElement.outerHTML")) as string).includes(VALUE));
		const first = `document.querySelector('[data-secret-item="itemdeploykey"] [role=switch]')`;
		await browser.evaluate(`${first}.click()`);
		await browser.wait(`${first}.getAttribute("aria-checked") === "true"`);
		// It stays where it was, and is among the always allowed when the page opens again.
		assert.equal(await browser.evaluate(`${first}.closest("[data-secret-group]")?.dataset.secretGroup`), "API credentials");
		await page.open((await browser.evaluate("location.pathname + location.search")) as string);
		await browser.wait(`${first} !== null && ${first}.closest("[data-secret-group]") === null`);
	} finally {
		await page.close(context);
		for (const [name, value] of Object.entries({ ONEPASSWORD_OP, OP_SERVICE_ACCOUNT_TOKEN })) {
			if (value === undefined) delete process.env[name];
			else process.env[name] = value;
		}
		await rm(folder, { recursive: true, force: true });
	}
});
