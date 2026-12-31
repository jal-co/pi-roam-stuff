// The apps behind an account at Executor on the real page: long names of actions stay beside their rules at any width.
import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { type Ctx, BACKGROUND_CONTEXT as context, type PiRoamPrincipal, until } from "@earendil-works/pi-roam/v1";
import { FileVaultKind } from "@earendil-works/pi-roam/v1/secrets";
import { OneThing } from "@earendil-works/pi-roam/v1/server";
import { owner as machineOwner, openPage, TEST_MODEL_PROVIDER, within } from "@earendil-works/pi-roam/v1/testing";
import { Mine } from "../contract.ts";
import { addressOf } from "./address.ts";
import { follow } from "./connect.ts";
import { FakeWeb, tool } from "./fake-web.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const PRIMITIVES = fileURLToPath(new URL("../../primitives/", import.meta.url));
const NAMES = ["DraftsCreate_bc215791", "DraftsCreateMedia_126e62bf", "SettingsSendAsSmimeInfoSetDefault_50e6aff3"];
const gmail = (name: string, readOnlyHint: boolean) =>
	tool(`gmail_api_users_gmailUsers${name}`, {
		description: `Live Gmail (gmail). Simple media upload for gmail.users.${name}: the request body is the content itself, see [Create and send draft emails](https://developers.google.com/workspace/gmail/api/guides/drafts).`,
		annotations: { readOnlyHint },
	});

/** What sticks out of the box around it, and what scrolls sideways or in a second place. */
const MISFITS = `(() => {
	const box = document.querySelector('ul[aria-label="Apps at Executor"]');
	const edge = box.getBoundingClientRect().right;
	const out = [...box.querySelectorAll('[data-primitive="select"], li span')]
		.filter((one) => one.getClientRects().length && one.getBoundingClientRect().right > edge + 0.5)
		.map((one) => one.textContent.slice(0, 60));
	const over = [...box.querySelectorAll("li")].flatMap((row) => {
		const [words, rule] = [row.querySelector(":scope > div"), row.querySelector(':scope > [data-primitive="select"]')];
		if (!words || !rule || !rule.getClientRects().length) return [];
		const range = document.createRange();
		range.selectNodeContents(words.firstElementChild);
		const [a, b] = [range.getBoundingClientRect(), rule.getBoundingClientRect()];
		return a.right > b.left + 0.5 && a.bottom > b.top + 0.5 && b.bottom > a.top + 0.5 ? [words.textContent.slice(0, 60)] : [];
	});
	let sideways = [];
	let scrollers = 0;
	let bottom = 0;
	for (let at = box; at; at = at.parentElement) {
		if (at.scrollWidth > at.clientWidth + 1 && at.clientWidth) sideways.push(at.className || at.tagName);
		if (/auto|scroll/.test(getComputedStyle(at).overflowY) && at.scrollHeight > at.clientHeight + 1) {
			scrollers++;
			at.scrollTop = at.scrollHeight;
			const page = at.firstElementChild;
			bottom = Math.round(at.getBoundingClientRect().bottom - page.lastElementChild.getBoundingClientRect().bottom);
		}
	}
	return { out, over, sideways, scrollers, bottom };
})()`;

it("keeps the rules of an app's actions in view beside long names, in wide and narrow windows", async () => {
	const web = new FakeWeb();
	await web.install();
	web.scopes = ["mcp"];
	web.tools = [...NAMES.map((name, at) => gmail(name, at === 2)), tool("call")];
	const page = await openPage(
		{
			plugins: [PRIMITIVES, ROOT, TEST_MODEL_PROVIDER],
			as: machineOwner,
			viewport: { width: 1200, height: 900, phone: false },
			allowWarnings: "only the layout counts here",
		},
		context,
	);
	try {
		const { as: owner, browser, server: t } = page;
		await t.host.root(async (ctx) => {
			const vault = await ctx.get(OneThing, { kind: FileVaultKind.name });
			await until(vault.thing, (id) => id !== "", within("the vault", ctx));
		}, context);
		await (await t.client(owner, context)).root(async (ctx: Ctx<PiRoamPrincipal>) => {
			const mine = await ctx.get(Mine, {});
			const { added } = await mine.look({ url: "https://mcp.executor.sh/mcp" }, ctx);
			const attempt = await mine.startSignIn({ service: added.service, method: "page", added }, ctx);
			const failure = await follow(
				attempt,
				async ({ notices }) => {
					const url = new URL(notices.find((notice) => notice.type === "auth_url")!.url);
					const back = new URL(url.searchParams.get("redirect_uri")!);
					back.search = new URLSearchParams({ code: "c", state: url.searchParams.get("state")! }).toString();
					return fetch(back);
				},
				ctx,
			);
			assert.equal(failure, undefined);
		}, context);
		const press = async (what: string, inside = "body") => {
			const button = `[...document.querySelectorAll(${JSON.stringify(`${inside} button`)})].findLast((one) => one.textContent.includes(${JSON.stringify(what)}) && one.getClientRects().length)`;
			await browser.wait(`Boolean(${button})`);
			await browser.evaluate(`${button}.click()`);
		};
		await page.open(await addressOf(t, owner));
		// Right after the sign-in its page opens by itself.
		await browser.wait(`Boolean(document.querySelector('ul[aria-label="Apps at Executor"]'))`);
		// The page for adding has its apps too, by name, and each leads to its rules.
		await browser.evaluate(`document.querySelector('[data-connections-page] nav a[href*="/-/add"]').click()`);
		const link = `document.querySelector('section[aria-label="Apps at Executor"] li a')`;
		await browser.wait(`${link}?.textContent.includes("Gmail")`);
		const field = `[...document.querySelectorAll("[data-connections-page] input")].at(0)`;
		const look = (words: string) =>
			browser.evaluate(
				`(() => { const field = ${field}; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, ${JSON.stringify(words)}); field.dispatchEvent(new Event("input", { bubbles: true })); })()`,
			);
		await look("zzz");
		await browser.wait(`!${link}`);
		await look("gma");
		await browser.wait(`Boolean(${link})`);
		if (process.env.SHOTS) await browser.screenshot(`${process.env.SHOTS}/search.png`);
		await look("");
		if (process.env.SHOTS)
			for (const [width, height] of [
				[1280, 900],
				[962, 676],
				[320, 640],
			] as const) {
				await browser.size({ width, height, phone: width < 500 });
				await new Promise((resolve) => setTimeout(resolve, 500));
				await browser.screenshot(`${process.env.SHOTS}/add-${width}.png`);
			}
		await browser.size({ width: 1200, height: 900, phone: false });
		await browser.evaluate(`${link}.click()`);
		await press("Gmail", 'ul[aria-label="Apps at Executor"]');
		await press("Each tool", 'ul[aria-label="Apps at Executor"]');
		await browser.wait(`document.body.innerText.includes("SettingsSendAsSmimeInfoSetDefault")`);
		for (const width of ["100%", "560px", "400px", "300px"]) {
			await browser.evaluate(
				`document.querySelector('ul[aria-label="Apps at Executor"]').closest('[data-connections-page]').firstElementChild.style.inlineSize = "${width}"`,
			);
			await new Promise((resolve) => setTimeout(resolve, 300));
			await browser.evaluate(`document.querySelector('ul[aria-label="Apps at Executor"]').scrollIntoView()`);
			if (process.env.SHOTS) await browser.screenshot(`${process.env.SHOTS}/apps-${Number.parseInt(width)}.png`);
			const { bottom, ...misfits } = (await browser.evaluate(MISFITS)) as Record<string, unknown> & {
				bottom: number;
			};
			assert.deepEqual(misfits, { out: [], over: [], sideways: [], scrollers: 1 }, `at ${width}`);
			assert.ok(bottom < 120, `${bottom} px of nothing below the page at ${width}`);
			if (process.env.SHOTS) await browser.screenshot(`${process.env.SHOTS}/end-${Number.parseInt(width)}.png`);
		}
	} finally {
		await page.close(context);
		web.uninstall();
	}
});
