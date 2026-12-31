// A request opened from the board: its first line stands clear of the dialog's edge and stays one line beside the Close,
// however long the session's name. Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1; COMMAND_SHOTS=<folder> takes pictures.
import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, sessionOf, uuidv7, withTicks } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, ROOT_MAIN, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, callAnswer, DESKTOP, ids, openPage, owner, PHONE, TEST_MODEL_PROVIDER, testModelProvider } from "@earendil-works/pi-roam/v1/testing";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

for (const theme of [[], [at("../../pierre-theme/")]])
	it(`keeps a request's first line whole and clear of the edge ${theme.length > 0 ? "in Pierre Dark" : "without a theme"}`, { skip: BROWSER_SKIP, timeout: 90_000 }, async () => {
		const page = await openPage({ plugins: [at("../../primitives/"), at("../"), at("../../ask/"), ...theme, TEST_MODEL_PROVIDER], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
		const { server, browser, as } = page;
		try {
			const by = { kind: "person", person: as.person } as const;
			const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
			const code = 'return JSON.stringify(await tools.jalco__ask__tools__confirm({ title: "Look for the old orders?" }));';
			const provider = await testModelProvider(server, { workspace: pi, by: as, script: [callAnswer("codemode", { code }), "Done."] }, context);
			const input = { model: { provider, model: ids.model("faux-1"), thinking: "off" } } as const;
			const name = "Moving the shop: copy the orders, archive the old pages and mentions";
			const session = await server.host.root(async (ctx) => sessionOf((await makeWorkspace(await ctx.get(Things, {}), SessionWorkspace, { workspace: pi, name, input, by }, ctx)).workspace), context);
			const client = await server.client(as, context);
			await client.root(async (ctx) => {
				const conversation = await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN });
				await withTicks(conversation, "send")!.submit({ parts: ["go"], whenBusy: "steer", requestId: uuidv7() }, ctx);
			}, context);

			await page.open(`/w/${pi}?app=pi.coding.app`);
			const board = `[...document.querySelectorAll("[data-coding-rail] a")].find((each) => each.textContent.startsWith("Board"))`;
			await browser.wait(`${board} !== undefined`);
			await browser.evaluate(`${board}.click()`);
			const answer = `[...document.querySelectorAll("[data-ui=command] button")].find((each) => each.textContent.trim() === "Answer")`;
			await browser.wait(`${answer} !== undefined`);
			// The dialog as it first shows, before the request itself was read.
			await browser.evaluate(`(() => {
				const seen = new MutationObserver(() => {
					const dialog = document.querySelector("[data-primitive=dialog-content]");
					if (!dialog) return;
					seen.disconnect();
					window.first = { words: dialog.textContent, height: dialog.getBoundingClientRect().height };
					window.firstDialog = dialog.cloneNode(true);
				});
				seen.observe(document.body, { childList: true, subtree: true });
				${answer}.click();
			})()`);
			const line = `document.querySelector("[data-primitive=dialog-content] [data-request-from]")`;
			await browser.wait(`${line} !== null`);

			await browser.settled("[data-primitive=dialog-content]");
			// SAFETY: set above, before the dialog could show.
			const first = (await browser.evaluate("window.first")) as { words: string; height: number };
			assert.match(first.words, /Moving the shop.*just now.*Look for the old orders\?/s);
			// SAFETY: a rectangle's height is a number.
			const height = (await browser.evaluate(`document.querySelector("[data-primitive=dialog-content]").getBoundingClientRect().height`)) as number;
			assert.ok(Math.abs(height - first.height) <= 8, `it opens at ${first.height}px and becomes ${height}px`);

			for (const [width, height, phone] of [[DESKTOP.width, DESKTOP.height, false], [962, 676, true], [PHONE.width, PHONE.height, true], [320, 700, true]] as const) {
				await browser.size({ width, height, phone });
				await browser.settled("[data-primitive=dialog-content]");
				if (process.env.COMMAND_SHOTS) await browser.screenshot(join(process.env.COMMAND_SHOTS, `answer-${theme.length > 0 ? "pierre" : "plain"}-${width}.png`));
				// SAFETY: the script returns exactly these three.
				const seen = (await browser.evaluate(`(() => {
					const line = ${line}, box = line.getBoundingClientRect();
					const dialog = line.closest("[data-primitive=dialog-content]").getBoundingClientRect();
					const close = document.querySelector("[data-primitive=dialog-corner]").getBoundingClientRect();
					return { above: box.top - dialog.top, lines: Math.round(box.height / parseFloat(getComputedStyle(line).lineHeight)), clear: line.lastElementChild.getBoundingClientRect().right <= close.left };
				})()`)) as { above: number; lines: number; clear: boolean };
				assert.ok(seen.above >= 12, `${width}: ${seen.above}px above`);
				assert.deepEqual({ lines: seen.lines, clear: seen.clear }, { lines: 1, clear: true }, String(width));
			}
			// Dark from the device, without a choice in Your settings: the quiet answer is a tint, not a hole in the dialog.
			if (theme.length > 0) {
				const quiet = `[...document.querySelectorAll("[data-primitive=dialog-content] [data-variant=outline]")][0]`;
				const surface = `(() => { const probe = document.body.appendChild(document.createElement("i")); probe.style.background = "var(--semantic-color-background-surface)"; const colour = getComputedStyle(probe).backgroundColor; probe.remove(); return colour; })()`;
				assert.equal(await browser.evaluate(`document.documentElement.hasAttribute("data-color-scheme")`), false);
				assert.equal(await browser.evaluate(`getComputedStyle(${quiet}).backgroundColor === ${surface}`), false);
			}
		} finally {
			await page.close(context);
		}
	});
