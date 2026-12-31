// The list in the real app, as its Settings draw it: a Pi Roam update that renames the markers the rule relies on fails here.
// Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1; HIDE_SHOTS: a folder for screenshots.
import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { InstructionsKind } from "@earendil-works/pi-roam/v1/prompt";
import { BROWSER_SKIP, DESKTOP, openPage, owner, PHONE, thingsStore } from "@earendil-works/pi-roam/v1/testing";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const SHOTS = process.env.HIDE_SHOTS;
const LONG = `<b>${"Wolfeschlegelsteinhausenbergerdorff".repeat(3)}</b>`;
const SIZES = [
	["desktop", DESKTOP],
	["foldable", { ...DESKTOP, width: 962, height: 676 }],
	["phone", PHONE],
	["narrow", { ...PHONE, width: 320 }],
] as const;
/** The names of the entries that show, without the rows after them. */
const SHOWN = `[...document.querySelectorAll("[data-things-list] > li")].filter((each) => each.checkVisibility() &&
	!each.querySelector("[data-hide-things-open], [data-things-new-here]")).map((each) => each.querySelector("span + span").textContent)`;
const OPEN = "[data-hide-things-open]";
const DIALOG = `[data-primitive="dialog-content"]`;
const entry = (key: string) => `[data-hide-things-entry=${JSON.stringify(key)}]`;

it("hides an entry from the list, keeps it hidden, and brings it back", { skip: BROWSER_SKIP, timeout: 60_000 }, async () => {
	const page = await openPage(
		{
			plugins: ["primitives", "pierre-theme", "pi-controls", "jalco-sidebar", "hide-things"].map((name) => at(`../../${name}/`)),
			as: owner,
			viewport: DESKTOP,
			colorScheme: "dark",
		},
		context,
	);
	const { browser, server } = page;
	const shown = () => browser.evaluate<string[]>(SHOWN);
	const shows = (names: readonly string[]) => browser.wait(`JSON.stringify(${SHOWN}) === ${JSON.stringify(JSON.stringify(names))}`);
	const looks = async (name: string, selector: string) => {
		for (const [size, viewport] of SIZES) {
			await browser.size(viewport);
			await browser.evaluate(`document.querySelector("[data-things-list]").scrollIntoView()`);
			await browser.settled(selector);
			assert.deepEqual(
				await browser.evaluate(
					`[...document.querySelectorAll(${JSON.stringify(`${selector}, ${selector} *`)})].filter((each) => each.checkVisibility() && each.getBoundingClientRect().right > innerWidth + 1).map((each) => each.outerHTML.slice(0, 200))`,
				),
				[],
				`${name} fits ${size}`,
			);
			if (SHOTS) await browser.screenshot(join(SHOTS, `${name}-${size}.png`));
		}
		await browser.size(DESKTOP);
	};
	try {
		const things = await thingsStore(server.host, context);
		const by = { kind: "person", person: page.as.person } as const;
		const make = (kind: typeof DocumentKind.name, name: string, input: Record<string, unknown>) =>
			things.make({ workspace: things.pi, kind, name, input, by }, context);
		const second = await make(InstructionsKind.name, "Second", { text: "Be brief." });
		await make(InstructionsKind.name, "First", { text: "Be kind." });
		await make(DocumentKind.name, LONG, {});

		await page.open("/?app=pi.coding.app");
		await browser.wait(`document.querySelector("[data-coding-pi-settings]") !== null`);
		await browser.click("[data-coding-pi-settings]");
		await browser.wait(`document.querySelector(${JSON.stringify(OPEN)}) !== null`);
		const all = await shown();
		assert.ok(all.includes("Agent tools") && all.includes("Backup") && all.includes("Instructions"));

		// A group and a single thing.
		await browser.click(OPEN);
		await browser.wait(`document.querySelector(${JSON.stringify(entry("pi.harness.agent-tools"))}) !== null`);
		assert.equal(await browser.evaluate(`document.querySelectorAll("[data-hide-things-entry]").length`), all.length);
		await browser.click(entry("pi.harness.agent-tools"));
		await browser.click(entry("pi.backup.backup"));
		const less = all.filter((name) => name !== "Agent tools" && name !== "Backup");
		await shows(less);
		await looks("dialog", DIALOG);
		await browser.size(PHONE);
		assert.deepEqual(
			await browser.evaluate(
				`[...document.querySelectorAll(${JSON.stringify(`${DIALOG} [data-primitive="field-label"]`)})].filter((each) => each.getBoundingClientRect().height < 44).length`,
			),
			0,
		);
		await browser.size(DESKTOP);

		// Back closes the dialog, and what is hidden stays so on the next visit.
		await browser.evaluate("history.back()");
		await browser.wait(`document.querySelector(${JSON.stringify(DIALOG)}) === null`);
		await browser.wait(`document.activeElement?.matches(${JSON.stringify(OPEN)})`);
		assert.match(await browser.evaluate(`document.querySelector(${JSON.stringify(OPEN)}).textContent`), /2 hidden/);
		await looks("list", "[data-things-list]");
		await page.open(await browser.evaluate<string>("location.pathname + location.search"));
		await browser.wait(`document.querySelector(${JSON.stringify(OPEN)}) !== null`);
		await shows(less);

		await browser.click(OPEN);
		await browser.wait(`document.querySelector(${JSON.stringify(entry("pi.backup.backup"))}) !== null`);
		await browser.click(entry("pi.backup.backup"));
		await shows(all.filter((name) => name !== "Agent tools"));
		await browser.click(`${DIALOG} [data-primitive="dialog-footer"] button`);
		await shows(all);

		// An open group goes with its things, and stays away once a single thing is left of it.
		await browser.evaluate("history.back()");
		await browser.wait(`document.querySelector(${JSON.stringify(DIALOG)}) === null`);
		await browser.click(`[data-things-kind-group="${InstructionsKind.name}"]`);
		await browser.wait(`document.querySelectorAll("[data-things-kind-item]").length === 2`);
		await browser.click(OPEN);
		await browser.wait(`document.querySelector(${JSON.stringify(entry(InstructionsKind.name))}) !== null`);
		await browser.click(entry(InstructionsKind.name));
		const without = all.filter((name) => name !== "Instructions");
		await shows(without);
		await things.remove({ workspace: things.pi, thing: second }, context);
		await browser.wait(`document.querySelector("[data-things-kind-item]") === null`);
		await shows(without);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(server.errors, []);
	} finally {
		await page.close(context);
	}
});
