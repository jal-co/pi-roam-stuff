// The page in the coding app, in a browser, with Command's Fix button on it. Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1.
import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type KindName, type SessionId, sessionOf, ThingsList, until } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, DESKTOP, openPage, owner, PHONE } from "@earendil-works/pi-roam/v1/testing";
import type { Sighting } from "../own.ts";
import { readmeShot } from "../../../shared/test/readme-shot.mts";
import { Store } from "../store.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const SHOTS = process.env.SHOTS;
const HOUR = 3_600_000;
const SIZES = { wide: DESKTOP, foldable: { ...DESKTOP, width: 962, height: 676 }, phone: PHONE };

process.env.COMMAND_LINEAR_CONFIG = "/nonexistent";

const WHAT: readonly (readonly [Sighting["kind"], string, string, number])[] = [
	["blocked", "checklist", "checklist: this is work of several steps and the person can't see where it stands.", 4],
	["hung", "command", "pnpm --filter web dev", 3],
	["missing-command", "ffmpeg", "ffmpeg -i demo.webm -vf scale=1280:-2 demo.mp4", 3],
	["corrected", "Starts a second dev server instead of using the running one", "There's one running already, use that", 2],
	["needless", "Asks for a link it could look up", "It's in the README, like last time", 1],
];

for (const withCommand of [true, false])
	it(`shows what keeps happening and settles it, ${withCommand ? "with" : "without"} Command`, { skip: BROWSER_SKIP, timeout: 180_000 }, async () => {
		const look = SHOTS ? [at("../../pierre-theme/")] : [];
		const page = await openPage({ plugins: [at("../../primitives/"), ...look, ...(withCommand ? [at("../../command/")] : []), at("../")], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
		try {
			const { browser, server } = page;
			const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
			const text = (selector: string) => browser.evaluate<string>(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? ""`);
			await page.open(`/w/${pi}?app=pi.coding.app`);
			await browser.wait(`document.querySelector("[data-friction-entry][href]") !== null`);
			await browser.evaluate(`document.querySelector("[data-friction-entry]").click()`);
			await browser.wait(`document.querySelector('[data-friction-page] [data-primitive="empty"]') !== null`);

			await server.host.root(async (ctx) => {
				const things = await ctx.get(Things, {});
				const sessions: SessionId[] = [];
				for (const name of ["Checkout redesign", "Flaky login test", "Release notes", "Search index"])
					sessions.push(sessionOf((await makeWorkspace(things, SessionWorkspace, { workspace: pi, name, input: {}, by: { kind: "person", person: page.as.person } }, ctx)).workspace));
				const store = await ctx.get(Store, {});
				for (const [n, session] of sessions.entries()) {
					const seen = WHAT.flatMap(([kind, subject, detail, chats], k) => (n < chats ? [{ kind, subject, detail, entry: k + 1, at: Date.now() - (n * 20 + k + 1) * HOUR }] : []));
					await store.report({ session, conversation: "1", next: 10, seen }, ctx);
				}
			}, context);
			const rows = `[...document.querySelectorAll("[data-friction-problem]")].map((each) => each.dataset.frictionProblem)`;
			await browser.wait(`${rows}.length === ${WHAT.length}`);
			assert.equal((await browser.evaluate<string[]>(rows))[0], "blocked:checklist");
			assert.match(await text("[data-friction-problem] [data-primitive=collapsible-trigger]"), /Blocked: checklist4 times in 4 chats/);
			assert.match(await text("[data-friction-entry]"), /5$/);

			const first = `document.querySelector("[data-friction-problem]")`;
			await browser.evaluate(`${first}.querySelector('[data-primitive="collapsible-trigger"]').click()`);
			await browser.wait(`${first}.textContent.includes("Checkout redesign") && ${first}.querySelectorAll("a[href]").length === 4`);
			if (SHOTS && withCommand) await readmeShot(browser, join(SHOTS, "readme.webp"), DESKTOP);
			if (SHOTS)
				for (const [name, size] of Object.entries(SIZES)) {
					await browser.size(size);
					await new Promise((resolve) => setTimeout(resolve, 600));
					await browser.screenshot(join(SHOTS, `friction-${withCommand ? "command" : "alone"}-${name}.png`));
				}
			await server.host.root(async (ctx) => {
				const store = await ctx.get(Store, {});
				const long = { kind: "corrected", subject: "averyverylongword".repeat(11), detail: "/".padEnd(290, "long"), entry: 20, at: 20 * HOUR + Date.now() - 60 * HOUR } as const;
				await store.report({ session: "gone", conversation: "1", next: 21, seen: [long] }, ctx);
			}, context);
			await browser.wait(`${rows}.length === ${WHAT.length + 1}`);
			await browser.evaluate(`[...document.querySelectorAll('[data-friction-problem^="said:avery"] button')][0].click()`);
			await browser.size(PHONE);
			assert.deepEqual(await browser.evaluate(`[...document.querySelectorAll("[data-friction-page] *")].filter((each) => each.checkVisibility() && each.getBoundingClientRect().right > innerWidth).map((each) => each.outerHTML.slice(0, 120))`), []);
			if (SHOTS) await browser.screenshot(join(SHOTS, "friction-long-phone.png"));
			await server.host.root(async (ctx) => (await ctx.get(Store, {})).forget({ session: "gone" }, ctx), context);
			await browser.wait(`${rows}.length === ${WHAT.length}`);
			assert.equal(await browser.evaluate(`document.documentElement.scrollWidth <= innerWidth`), true);
			await browser.size(DESKTOP);

			const press = (row: string, word: string) => browser.evaluate(`[...document.querySelector(${JSON.stringify(`[data-friction-problem="${row}"]`)}).querySelectorAll("button")].find((each) => each.textContent === ${JSON.stringify(word)}).click()`);
			assert.equal(await browser.evaluate(`[...document.querySelectorAll("[data-friction-problem] button")].filter((each) => each.textContent === "Fix").length`), withCommand ? WHAT.length : 0);
			await press("hung:command", "Dismiss");
			await browser.wait(`${rows}.length === ${WHAT.length - 1}`);
			await browser.wait(`document.activeElement?.closest("[data-friction-problem]")?.dataset.frictionProblem === "missing-command:ffmpeg"`);
			if (withCommand) {
				await browser.wait(`[...document.querySelectorAll('[data-friction-problem="missing-command:ffmpeg"] button')].some((each) => each.textContent === "Fix" && !each.disabled)`);
				await press("missing-command:ffmpeg", "Fix");
				await browser.wait(`${rows}.length === ${WHAT.length - 2}`);
			}
			await browser.evaluate(`document.querySelectorAll('[data-friction-page] [role="tab"]')[1].focus()`);
			await browser.evaluate(`document.querySelectorAll('[data-friction-page] [role="tab"]')[1].click()`);
			await browser.wait(`${rows}.length === ${withCommand ? 2 : 1}`);
			if (SHOTS) await browser.screenshot(join(SHOTS, `friction-handled-${withCommand}.png`));
			await press("hung:command", "Put back");
			await browser.wait(`${rows}.length === ${withCommand ? 1 : 0}`);
			if (!withCommand) return;
			await page.open(`/w/${pi}/t/${await boardOf(page)}?app=pi.coding.app`);
			const tab = `[...document.querySelectorAll("[role=tab]")].find((each) => each.textContent.startsWith("Tasks"))`;
			await browser.wait(`${tab} !== undefined`);
			await browser.evaluate(`${tab}.click()`);
			await browser.wait(`document.querySelector('section[aria-label="Queued fixes"]')?.textContent.includes("ffmpeg isn't installed. 3 times in 3 chats")`);
		} finally {
			await page.close(context);
		}
	});

/** Command's board; its contract is another plugin's, so it goes by its name here. */
const boardOf = (page: Awaited<ReturnType<typeof openPage>>) =>
	page.server.host.root(async (ctx) => {
		const pi = await (await ctx.get(Things, {})).pi({}, ctx);
		const things = await ctx.get(ThingsList, { workspace: pi, kind: "jalco.command.board" as KindName, from: "" });
		return (await until(things.list, (list) => list.rows.length > 0, ctx)).rows[0]!.thing;
	}, context);
