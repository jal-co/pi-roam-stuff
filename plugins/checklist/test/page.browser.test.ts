// The checklist in a real browser, set by an agent's own calls: whole in the chat once, for the newest update, and as one
// line by the message box, gone once every step is done. Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1;
// CHECKLIST_SHOTS keeps pictures.
import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, sessionOf, uuidv7, withTicks } from "@earendil-works/pi-roam/v1";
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
import type { Step } from "../contract.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const SHOTS = process.env.CHECKLIST_SHOTS;

const WORDS = [
	["Read how tiles are cached", "Reading how tiles are cached"],
	["Keep tiles for offline use", "Keeping tiles for offline use"],
	[
		"Show the space they take in Settings, with a way to clear them that says how much comes back",
		"Showing the space they take in Settings, with a way to clear them that says how much comes back",
	],
	["Test it without a network", "Testing it without a network"],
] as const;
/** The list with `done` steps done and the next one under way. */
const steps = (done: number): Step[] =>
	WORDS.map(([text, activeForm], n) => ({
		text,
		activeForm,
		status: n < done ? "done" : n === done ? "active" : "pending",
	}));
const set = (done: number) => callAnswer("jalco__checklist__plan__update", { steps: steps(done) });
const wait = (seconds: number) =>
	callAnswer("codemode", { code: `await tools.bash({ command: "sleep ${seconds}" }); return "waited"` });

for (const colorScheme of ["dark", "light"] as const)
	it(`shows the list in the chat and by the message box, ${colorScheme}`, {
		skip: BROWSER_SKIP,
		timeout: 110_000,
	}, async () => {
		const page = await openPage(
			{
				plugins: [at("../../primitives/"), at("../"), at("../../pierre-theme/"), at("../../ask/"), TEST_MODEL_PROVIDER],
				as: owner,
				viewport: DESKTOP,
				colorScheme,
			},
			context,
		);
		const { server: t, browser } = page;
		try {
			const by = { kind: "person", person: page.as.person } as const;
			const client = await t.client(page.as, context);
			const pi = await t.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
			const script = [
				set(0),
				set(1),
				set(2),
				wait(12),
				"The tiles are kept. Testing without a network is left.",
				set(4),
				"It works without a network too.",
			];
			const provider = await testModelProvider(t, { workspace: pi, by: page.as, script }, context);
			const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
			const session = await t.host.root(
				async (ctx) =>
					sessionOf(
						(
							await makeWorkspace(
								await ctx.get(Things, {}),
								SessionWorkspace,
								{ workspace: pi, name: "Offline maps", input: { model }, by },
								ctx,
							)
						).workspace,
					),
				context,
			);
			const say = (text: string) =>
				client.root(async (ctx) => {
					const feed = await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN });
					await withTicks(feed, "send")!.submit({ parts: [text], whenBusy: "steer", requestId: uuidv7() }, ctx);
				}, context);
			const shot = async (name: string) => {
				if (SHOTS) await browser.screenshot(join(SHOTS, `${colorScheme}-${name}.png`));
			};
			const pinned = `document.querySelector("[data-checklist-pinned]")`;
			const cards = `document.querySelectorAll("[data-checklist-card]")`;
			const list = `document.querySelector("[data-primitive=popover-content][data-state=open]")`;
			const inside = (what: string) =>
				browser.evaluate(
					`(() => { const r = ${what}.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })()`,
				);

			await page.open(`/w/${pi}/${session}?app=pi.coding.app`);
			await say("Make the map work offline.");
			await browser.wait(
				`${pinned}?.textContent.includes("2 of 4 done") && ${pinned}.textContent.includes("Showing the space")`,
			);
			await browser.wait(`${cards}.length === 1 && ${cards}[0].textContent.includes("2 of 4 done")`);
			assert.equal(
				await browser.evaluate(`${cards}[0].querySelector("[aria-current=step] [data-primitive=spinner]") !== null`),
				true,
				"it turns while the agent works",
			);
			await shot("working");

			for (const [name, size] of [
				["desktop", DESKTOP],
				["duo", { ...DESKTOP, width: 962, height: 676 }],
				["phone", PHONE],
				["narrow", { ...PHONE, width: 320 }],
			] as const) {
				await browser.size(size);
				await browser.wait(`innerWidth === ${size.width}`);
				if (name === "desktop")
					await browser.wait(
						`document.body.textContent.includes("is left.") && !${pinned}.querySelector("[data-primitive=spinner]")`,
					);
				assert.equal(await inside(pinned), true, `the line fits: ${name}`);
				await shot(name);
				await browser.evaluate(`${pinned}.querySelector("button").focus()`);
				await browser.enter();
				await browser.wait(`${list}?.querySelectorAll("li").length === 4`);
				await browser.settled("[data-primitive=popover-content]");
				assert.equal(await inside(list), true, `the list fits: ${name}`);
				await shot(`${name}-open`);
				await browser.escape();
				await browser.wait(`${list} === null`);
				await browser.wait(`document.activeElement === ${pinned}.querySelector("button")`);
			}

			await browser.size(DESKTOP);
			await say("Test it.");
			await browser.wait(`document.body.textContent.includes("without a network too.") && ${pinned} === null`);
			await browser.wait(`${cards}.length === 1 && ${cards}[0].textContent.includes("4 of 4 done")`);
			await shot("done");
			assert.deepEqual(browser.errors, []);
		} finally {
			await page.close(context);
		}
	});
