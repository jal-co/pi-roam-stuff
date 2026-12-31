// roam-test: plugins ../primitives
// The button under a new session's composer, while nothing is connected.
import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT } from "@earendil-works/pi-roam/v1";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { waitFor } from "@testing-library/dom";
import { BEARER } from "../added.ts";
import { Mine } from "../contract.ts";
import type { ServiceId } from "../services.ts";
import { FirstConnection } from "../web/start.tsx";
import { drawnPage } from "./page.ts";

const NAME = "Connect Accounts & Services";

it("leads to the connections until there is one", async () => {
	const page = await drawnPage({ as: "editor" });
	const props = { where: { workspace: page.team } } as unknown as ComposerButtonProps;
	page.render(<FirstConnection {...props} />);
	await page.user.click(await page.screen.findByRole("button", { name: NAME }));
	await waitFor(() => assert.match(location.pathname, /\/t\//));
	const service = "added-diary" as ServiceId;
	await page.host.root(async (ctx) => {
		const mine = await ctx.get(Mine, {});
		const url = "https://diary.invalid/mcp";
		await mine.add({ service, title: "Diary", url, from: "", signIn: "none", header: BEARER }, ctx);
	}, BACKGROUND_CONTEXT);
	await waitFor(() => assert.equal(page.screen.queryByRole("button", { name: NAME }), null));
});

it("shows nothing in a session's own composer", async () => {
	const page = await drawnPage({ as: "editor" });
	const props = { where: { workspace: page.team, session: page.team } } as unknown as ComposerButtonProps;
	page.render(<FirstConnection {...props} />);
	await page.loaded();
	assert.equal(page.screen.queryByRole("button", { name: NAME }), null);
});
