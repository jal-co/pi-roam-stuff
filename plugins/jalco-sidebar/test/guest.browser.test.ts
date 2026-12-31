// The sidebar of somebody invited to one chat or one project, who may not see the place all chats are in. Needs
// CHROMIUM_BIN and PI_ROAM_BROWSER_TESTS=1; SIDEBAR_SHOTS: a folder for screenshots.
import assert from "node:assert/strict";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, DESKTOP, ids, openPage, owner, PHONE, person } from "@earendil-works/pi-roam/v1/testing";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const SHOTS = process.env.SIDEBAR_SHOTS;

for (const [shared, role] of [["chat", "viewer"], ["chat", "participant"], ["project", "editor"]] as const)
	it(`lists what is shared with a ${role} of one ${shared}`, { skip: BROWSER_SKIP, timeout: 90_000 }, async () => {
		const folder = await realpath(await mkdtemp(join(tmpdir(), "sidebar-guest-")));
		let address = "";
		const plugins = [at("../../primitives/"), at("../"), at("../../pierre-theme/")];
		const page = await openPage(
			{
				plugins,
				viewport: DESKTOP,
				colorScheme: "dark",
				as: async (server, ctx) => {
					const by = { kind: "person", person: (await owner(server, ctx)).person } as const;
					const { pi, home, chat } = await server.host.root(async (root) => {
						const things = await root.get(Things, {});
						const pi = await things.pi({}, root);
						const project = { workspace: pi, name: "shop", input: { folder: ids.folder(folder) }, by };
						const home = (await makeWorkspace(things, Project, project, root)).workspace;
						const make = async (name: string) =>
							(await makeWorkspace(things, SessionWorkspace, { workspace: home, name, input: {}, by }, root)).workspace;
						const chat = await make("Plan the spring sale");
						if (shared === "chat") await make("Not for guests");
						return { pi, home, chat };
					}, ctx);
					address = `/w/${pi}/${home}/${chat}?app=pi.coding.app`;
					return person(server, { name: "Guest", in: [shared === "chat" ? chat : home], role }, ctx);
				},
			},
			context,
		);
		const { browser } = page;
		try {
			await page.open(address);
			await browser.wait(`document.querySelector("[data-coding-rail]")?.textContent.includes("Plan the spring sale")`);
			// Whether they may see all of it is answered a moment after the first paint.
			await new Promise((done) => setTimeout(done, 1000));
			const text = await browser.evaluate<string>("document.body.innerText");
			assert.match(text, /Plan the spring sale/);
			assert.doesNotMatch(text, /Not for guests|stopped with an error/);
			assert.deepEqual(browser.errors, []);
			if (SHOTS)
				for (const [name, size] of [["wide", DESKTOP], ["duo", { ...DESKTOP, width: 962, height: 676 }], ["phone", PHONE]] as const) {
					await browser.size(size);
					await browser.screenshot(join(SHOTS, `guest-${shared}-${role}-${name}.png`));
				}
		} finally {
			await page.close(context);
			await rm(folder, { recursive: true, force: true });
		}
	});
