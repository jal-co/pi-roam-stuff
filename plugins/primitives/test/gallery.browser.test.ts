// The gallery in a real Pi: it opens from its address, shows every name a theme can select, follows light and dark, and fits
// a phone. Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1; with GALLERY_SHOTS=<folder> it also takes pictures.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP, DESKTOP, openPage, owner, PHONE } from "@earendil-works/pi-roam/v1/testing";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const SHOTS = process.env.GALLERY_SHOTS;
const THEMED = process.env.GALLERY_PLAIN === undefined;

const names = new Set(
	["primitives.css", "fields.css", "display.css", "cards.css"].flatMap((file) =>
		[...readFileSync(at(`../${file}`), "utf8").matchAll(/data-primitive="([a-z-]+)"/g)].map(([, name]) => name ?? ""),
	),
);

it("shows every part, its names and its contrast", { skip: BROWSER_SKIP }, async () => {
	const plugins = [at("../"), ...(THEMED ? [at("../../pierre-theme/")] : [])];
	const page = await openPage({ plugins, as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	const measured = "document.querySelector('[data-gallery-low]') !== null";
	try {
		await page.open("/?app=jalco.primitives.gallery");
		await browser.wait(measured);

		assert.equal(await browser.evaluate("document.querySelector('[data-primitives-gallery]').scrollTop"), 0);

		const said = await browser.evaluate(
			"[...document.querySelectorAll('[data-primitives-gallery] section code')].map((each) => each.textContent)",
		);
		assert.ok(Array.isArray(said));
		assert.deepEqual(
			[...names].filter((name) => !said.includes(name)),
			[],
		);

		for (const [width, height, phone] of [
			[1280, 900, false],
			[962, 676, true],
			[PHONE.width, PHONE.height, true],
		] as const)
			for (const scheme of ["light", "dark"] as const) {
				await browser.size({ width, height, phone });
				await browser.colorScheme(scheme);
				await page.open("/?app=jalco.primitives.gallery");
				await browser.wait(measured);
				await sleep(300);
				assert.equal(
					await browser.evaluate(
						"(() => { const page = document.querySelector('[data-primitives-gallery]'); return page.scrollWidth <= page.clientWidth; })()",
					),
					true,
					`${width} ${scheme}`,
				);
				if (SHOTS === undefined) continue;
				console.log(
					width,
					scheme,
					await browser.evaluate(
						"[...document.querySelectorAll('[aria-labelledby=gallery-contrast] li')].map((each) => each.textContent).join('\\n')",
					),
				);
				const steps = Number(
					await browser.evaluate(
						"Math.ceil(document.querySelector('[data-primitives-gallery]').scrollHeight / document.querySelector('[data-primitives-gallery]').clientHeight)",
					),
				);
				for (let step = 0; step < steps; step += 1) {
					await browser.evaluate(
						`(() => { const page = document.querySelector('[data-primitives-gallery]'); page.scrollTop = ${step} * page.clientHeight; })()`,
					);
					await sleep(150);
					await browser.screenshot(`${SHOTS}/${width}-${scheme}-${step}.png`);
				}
			}
	} finally {
		await page.close(context);
	}
});

it("runs the theme that the guide shows, and it reads well in light and dark", { skip: BROWSER_SKIP }, async () => {
	const folder = mkdtempSync(join(tmpdir(), "guide-theme-"));
	const theme = join(folder, "moss");
	mkdirSync(theme);
	const guide = readFileSync(at("../docs/themes.md"), "utf8");
	for (const file of ["plugin.json", "sheet.ts", "server.ts"]) {
		const code = guide.split(`\`${file}\`:\n\n`)[1]?.match(/^```\w+\n([\s\S]*?)```/)?.[1];
		assert.ok(code, file);
		writeFileSync(join(theme, file), code);
	}
	writeFileSync(join(theme, "package.json"), '{ "name": "acme-moss", "version": "0.1.0", "type": "module" }');
	const page = await openPage(
		{ plugins: [at("../"), theme], as: owner, viewport: DESKTOP, colorScheme: "light" },
		context,
	);
	const { browser } = page;
	try {
		for (const [scheme, fill] of [
			["light", "rgb(47, 107, 58)"],
			["dark", "rgb(143, 209, 158)"],
		] as const) {
			await browser.colorScheme(scheme);
			await page.open("/?app=jalco.primitives.gallery");
			await browser.wait("document.querySelector('[data-gallery-low]') !== null");
			const button = "getComputedStyle(document.querySelector('[data-primitives-gallery] [data-variant=primary]'))";
			assert.equal(await browser.evaluate(`${button}.backgroundColor`), fill);
			assert.equal(await browser.evaluate(`${button}.borderRadius`), "99px");
			assert.equal(
				await browser.evaluate(
					"[...document.querySelectorAll('[aria-labelledby=gallery-contrast] li')].filter((each) => each.textContent.includes('Too low')).map((each) => each.textContent).join()",
				),
				"",
				scheme,
			);
		}
	} finally {
		await page.close(context);
		rmSync(folder, { recursive: true, force: true });
	}
});
