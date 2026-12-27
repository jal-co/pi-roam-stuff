// The pull requests page in a real browser over a stand-in `gh`, which also writes down what it was asked to do.
// Needs CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1. ROAM_GIT_SHOTS=<folder> takes pictures.
import assert from "node:assert/strict";
import { chmod, cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, ThingsList, until } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	BROWSER_SKIP,
	DESKTOP,
	ids,
	openPage,
	owner,
	PHONE,
	TEST_MODEL_PROVIDER,
	testModelProvider,
} from "@earendil-works/pi-roam/v1/testing";
import { PullsKind } from "../pulls.ts";
import { FILES, LISTS, PULL, SHA } from "./pulls-fixtures.ts";
import { ghCheck, ghNowDetails, ghView } from "./watch-fixtures.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const KIT = fileURLToPath(new URL("../../kit/", import.meta.url));
const THEME = fileURLToPath(new URL("../../pierre-theme/", import.meta.url));
const SHOTS = process.env.ROAM_GIT_SHOTS;

const NOW = { checks: [ghCheck("test", "fail")] };

const GH = `#!/bin/sh
dir=$(dirname "$0")
case "$*" in
  "pr view"*) cat "$dir/view.json" ;;
  "event listen"*) exit 1 ;;
  "api graphql -"*) case "$*" in *"--input -"*) ;; *) cat "$dir/details.json"; exit 0 ;; esac
    body=$(cat)
    case "$body" in
      *mutation*) printf '%s\\n' "$body" >> "$dir/done"; echo '{"data":{}}' ;;
      *"search(query"*involves:@me*) cat "$dir/others.json" ;;
      *"search(query"*author:@me*) cat "$dir/mine.json" ;;
      *"search(query"*) cat "$dir/asked.json" ;;
      *) cat "$dir/pull.json" ;;
    esac ;;
  *"/files?"*) cat "$dir/files.json" ;;
  *) printf '%s ' "$*" >> "$dir/done"; cat >> "$dir/done"; echo >> "$dir/done"; echo '{}' ;;
esac
`;

it("lists, shows and acts on pull requests", { skip: BROWSER_SKIP }, async () => {
	const dir = await mkdtemp(join(tmpdir(), "roam-git-"));
	const path = process.env.PATH;
	const plugin = join(ROOT, ".e2e", String(process.pid), "jalco-roam-git");
	await rm(plugin, { recursive: true, force: true });
	await mkdir(plugin, { recursive: true });
	for (const name of await readdir(ROOT))
		if (!["node_modules", "test", ".e2e"].includes(name))
			await cp(join(ROOT, name), join(plugin, name), { recursive: true });
	for (const [name, value] of Object.entries({
		...LISTS,
		pull: PULL,
		files: FILES,
		view: ghView(NOW),
		details: ghNowDetails(NOW),
	}))
		await writeFile(join(dir, `${name}.json`), JSON.stringify(value));
	await writeFile(join(dir, "done"), "");
	await writeFile(join(dir, "gh"), GH);
	await chmod(join(dir, "gh"), 0o755);
	process.env.PATH = `${dir}:${path ?? ""}`;
	const page = await openPage(
		{
			plugins: [KIT, plugin, THEME, TEST_MODEL_PROVIDER],
			as: owner,
			viewport: DESKTOP,
			colorScheme: process.env.ROAM_GIT_LIGHT === undefined ? "dark" : "light",
		},
		context,
	);
	const { server: t, browser } = page;
	try {
		const client = await t.client(page.as, context);
		const pi = await t.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
		const thing = await client.root(async (ctx) => {
			const things = await ctx.get(ThingsList, { workspace: pi, kind: PullsKind.name, from: "" });
			return (await until(things.list, (list) => list.rows.length > 0, ctx)).rows[0]!.thing;
		}, context);
		const shot = async (name: string) => {
			if (SHOTS === undefined) return;
			await new Promise((resolve) => setTimeout(resolve, 400));
			await browser.screenshot(join(SHOTS, `${name}.png`));
		};
		const button = (words: string, within = "document") =>
			`[...${within}.querySelectorAll("button, [role=tab], [role=menuitemradio]")].find((each) => each.offsetParent !== null && (each.getAttribute("aria-label") ?? each.textContent.trim()) === ${JSON.stringify(words)})`;
		const press = async (words: string, within?: string) => {
			await browser.wait(`${button(words, within)} !== undefined && !${button(words, within)}.disabled`);
			await browser.evaluate(
				`(() => { const at = ${button(words, within)}; for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) at.dispatchEvent(new (type.startsWith("pointer") ? PointerEvent : MouseEvent)(type, { bubbles: true, cancelable: true, button: 0 })); })()`,
			);
		};
		const type = (label: string, words: string) =>
			browser.evaluate(
				`(() => { const at = document.querySelector('textarea[aria-label=${JSON.stringify(label)}]'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(at, ${JSON.stringify(words)}); at.dispatchEvent(new Event("input", { bubbles: true })); })()`,
			);
		const done = async (count: number) => {
			for (let tries = 0; tries < 100; tries++) {
				const lines = (await readFile(join(dir, "done"), "utf8"))
					.trim()
					.split("\n")
					.filter((line) => line !== "");
				if (lines.length >= count) return lines;
				await new Promise((resolve) => setTimeout(resolve, 50));
			}
			throw new Error(`gh was not asked ${count} times`);
		};
		const has = (words: string) => browser.wait(`document.body.innerText.includes(${JSON.stringify(words)})`);

		await page.open(`/w/${pi}/t/${thing}?app=pi.coding.app`);
		await browser.wait(`document.querySelectorAll("[data-pull-row]").length === 4`);
		assert.deepEqual(
			await browser.evaluate(
				`[...document.querySelectorAll("[data-ui=kit] section h2")].map((each) => each.textContent)`,
			),
			["Your review", "Yours", "Involved"],
		);
		await shot("list");
		await browser.evaluate(`document.querySelector('[data-pull-row="acme/shop#34"]').click()`);
		await has("Adds the API.");
		await shot("summary");

		// The head and the way to answer stay on screen, however long it is.
		assert.ok(
			await browser.evaluate(
				`document.querySelector('[aria-label="Comment or review"]').getBoundingClientRect().bottom <= innerHeight`,
			),
		);
		// Nobody's words run, load from elsewhere or cover the page.
		assert.equal(await browser.evaluate("window.pwned"), undefined);
		assert.equal(
			await browser.evaluate(
				`document.querySelectorAll('[data-pull] img[src*="evil"], [data-pull] script, [data-pull] [style*="fixed"], [data-pull] a[href^="javascript"]').length`,
			),
			0,
		);
		// The checks which need a look, and the reviewers, apps too.
		assert.deepEqual(
			await browser.evaluate(
				`[...document.querySelectorAll("section[aria-label=Checks] [data-run]")].map((each) => each.dataset.run)`,
			),
			["fail", "running"],
		);
		await browser.wait(
			`document.querySelector('[aria-label="reviewbot: Changes requested before the last commits"]') !== null`,
		);

		// A thread is answered and resolved.
		await press("Reply");
		await browser.wait(`document.querySelector('textarea[aria-label=Reply]') !== null`);
		await type("Reply", "Fixed now");
		await press("Reply", `document.querySelector('textarea[aria-label=Reply]').parentElement`);
		assert.match((await done(1))[0]!, /pulls\/34\/comments\/5\/replies --input - \{"body":"Fixed now"\}/);
		await press("Resolve");
		assert.match((await done(2))[1]!, /resolveReviewThread.*"threadId":"T1"/);

		// A merge takes two presses and names the commit it was shown.
		await press("Squash and merge");
		await has("Confirm merge");
		assert.equal((await done(2)).length, 2);
		await press("Confirm merge");
		assert.match(
			(await done(3))[2]!,
			new RegExp(`mergePullRequest.*"mergeMethod":"SQUASH","expectedHeadOid":"${SHA}"`),
		);

		await press("Timeline");
		await has("opened it");
		await page.open(String(await browser.evaluate("location.pathname + location.search")));
		await browser.wait(`document.querySelector('[data-pull="acme/shop#34"] h1') !== null`);
		await has("opened it");
		await shot("timeline");

		// A comment on a line waits for the review.
		await press("Code");
		await browser.wait(`${button("Comment on line 2")} !== undefined`);
		await browser.evaluate(`[...document.querySelectorAll('[aria-label="Comment on line 2"]')].at(-1).click()`);
		await browser.wait(`document.querySelector('textarea[aria-label="Comment on line 2"]') !== null`);
		await type("Comment on line 2", "Why the count?");
		await press("Add to review");
		await has("Goes out with your review");
		await shot("code");
		assert.equal((await done(3)).length, 3);
		await press("Review, 1 waiting");
		await browser.wait(`document.querySelector('textarea[aria-label="Sum it up (optional)"]') !== null`);
		await shot("review");
		await press("Submit review");
		assert.match(
			(await done(4))[3]!,
			/addPullRequestReview.*"event":"COMMENT".*"threads":\[\{"path":"src\/total.js","body":"Why the count\?","line":2,"side":"RIGHT"\}\]/,
		);
		await browser.wait(`!document.body.innerText.includes("Goes out with your review")`);

		await press("Side by side");
		await shot("split");
		// Nothing runs off the page on a foldable or a phone, where the pull request covers the list.
		for (const [name, size] of [
			["foldable", { ...DESKTOP, width: 962, height: 676 }],
			["phone", PHONE],
		] as const) {
			await browser.size(size);
			await press("Summary");
			await shot(`summary-${name}`);
			assert.ok(
				await browser.evaluate(
					`document.querySelector("[data-pull]").getBoundingClientRect().right <= innerWidth && document.documentElement.scrollWidth <= innerWidth`,
				),
				name,
			);
			await press("Code");
			await shot(`code-${name}`);
		}
		await press("Back to the list");
		await browser.wait(
			`document.querySelectorAll("[data-pull-row]").length === 4 && document.querySelector("[data-pull]") === null`,
		);
		await shot("list-phone");

		// Beside a chat: the same, with the watch.
		await mkdir(join(dir, "repo"));
		const by = { kind: "person", person: page.as.person } as const;
		const { home, session } = await t.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			const { workspace: home } = await makeWorkspace(
				things,
				Project,
				{ workspace: pi, name: "Shop", input: { folder: ids.folder(join(dir, "repo")) }, by },
				ctx,
			);
			const provider = await testModelProvider(t, { workspace: home, by: page.as, script: ["Done."] }, ctx);
			const made = await makeWorkspace(
				things,
				SessionWorkspace,
				{
					workspace: home,
					name: "Fix",
					input: { model: { provider, model: ids.model("faux-1"), thinking: "off" } },
					by,
				},
				ctx,
			);
			return { home, session: made.workspace };
		}, context);
		await browser.size(DESKTOP);
		await page.open(`/w/${pi}/${home}/${session}/-/~side/jalco.roam-git.pull-request?app=pi.coding.app`);
		await browser.wait(`document.querySelector('[data-pull="acme/shop#123"] h1') !== null`);
		await has("Adds the API.");
		await shot("beside");
		assert.ok(
			await browser.evaluate(
				`document.querySelector('[aria-label="Comment or review"]').getBoundingClientRect().bottom <= innerHeight`,
			),
		);
		await press("Watch");
		await browser.wait(`${button("Stop watching")} !== undefined`);
		await shot("beside-watched");
	} finally {
		process.env.PATH = path;
		await page.close(context);
		await rm(dir, { recursive: true, force: true });
		await rm(join(ROOT, ".e2e", String(process.pid)), { recursive: true, force: true });
	}
});
