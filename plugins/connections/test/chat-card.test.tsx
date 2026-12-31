// roam-test: plugins ../primitives
// The card an agent shows in the chat: what is connected, and the way to connect what isn't.
import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT } from "@earendil-works/pi-roam/v1";
import { waitFor, within } from "@testing-library/dom";
import { BEARER } from "../added.ts";
import { type Connection, Mine } from "../contract.ts";
import type { ServiceId } from "../services.ts";
import { ConnectionsEntry, meant, Service } from "../web/chat-card.tsx";
import { Connections } from "../web/page.tsx";
import type { Page } from "../web/route.ts";
import { drawnPage, piece } from "./page.ts";

async function card(...services: string[]) {
	const page = await drawnPage({ as: "editor" });
	await page.host.root(async (ctx) => {
		const service = "added-diary" as ServiceId;
		const url = "https://diary.invalid/mcp";
		await (await ctx.get(Mine, {})).add(
			{ service, title: "Diary", url, from: "", signIn: "none", header: BEARER },
			ctx,
		);
	}, BACKGROUND_CONTEXT);
	const props = { entry: { data: { services } } } as unknown as Parameters<typeof ConnectionsEntry>[0];
	page.render(<ConnectionsEntry {...props} />);
	return { page, shown: within(await page.screen.findByRole("region", { name: "Connections" })) };
}

it("shows what is connected, and the way to more", async () => {
	const { page, shown } = await card();
	assert.equal(shown.getAllByRole("listitem").length, 2);
	await page.user.click(shown.getByRole("button", { name: "Open Diary" }));
	await waitFor(() => assert.match(piece(), /^service\/added-/));
});

it("connects the services it was asked for, each once", async () => {
	const { page, shown } = await card("gmail", "Google Mail", "Gmail", "Figma", "Cloudflare", "Executor", "diary");
	for (const name of ["Connect Gmail", "Connect Figma", "Connect Cloudflare", "Connect Executor", "Open Diary"])
		shown.getByRole("button", { name });
	assert.equal(shown.getAllByRole("listitem").length, 6);
	await page.user.click(shown.getByRole("button", { name: "Connect Figma" }));
	await waitFor(() => assert.match(piece(), /^start\/figma$/));
});

it("leads to one more account, but only for a service it was asked for", async () => {
	const page = await drawnPage({ as: "editor" });
	const row = (connection: object, title: string) => ({
		...{ key: title, title, line: "", service: "" as const, url: "", places: [] },
		own: [{ name: "ada@example.com", status: "connected", ...connection } as unknown as Connection],
	});
	const gmail = row({ service: "gmail" }, "Gmail");
	const notes = row({ service: "added-notes", added: { signIn: "key", title: "Notes", url: "" } }, "Notes");
	const open = row({ service: "added-open", added: { signIn: "none", title: "Open", url: "" } }, "Open");
	page.render(
		<ul>
			<Service asked row={gmail} />
			<Service asked row={notes} />
			<Service asked row={open} />
			<Service asked={false} row={{ ...gmail, title: "Listed" }} />
		</ul>,
	);
	await page.user.click(await page.screen.findByRole("button", { name: "Gmail: Connect another account" }));
	await waitFor(() => assert.match(piece(), /^connect\/gmail$/));
	await page.user.click(page.screen.getByRole("button", { name: "Notes: Connect another account" }));
	await waitFor(() => assert.match(piece(), /^connect\/added-notes\/another$/));
	assert.equal(page.screen.getAllByRole("button", { name: /another account/ }).length, 2);
});

it("goes on to where the service is connected", async () => {
	const page = await drawnPage({ as: "editor" });
	const pages: Page[] = [];
	const go = (to: Page) => void pages.push(to);
	page.render(<Connections go={go} page={{ kind: "start", name: "gmail" }} replace={go} />);
	await waitFor(() => assert.deepEqual(pages.at(-1), { kind: "connect", service: "gmail" }));
});

it("looks for a service it doesn't know, with the name as plain text", async () => {
	const { page, shown } = await card("Nobody <b>\u202e");
	shown.getByText("Nobody <b>⟨U+202E⟩");
	await page.user.click(shown.getByRole("button", { name: "Search" }));
	await waitFor(() => assert.match(piece(), /^add\/Nobody/));
});

it("knows which service is meant", () => {
	const all = ["Outlook", "Outlook Calendar", "X", "Google Drive"].map((title) => ({ key: title, title }));
	const named = (name: string) => meant(name, all)?.title;
	assert.equal(named("outlook mail"), "Outlook");
	assert.equal(named("Outlook-Calendar"), "Outlook Calendar");
	assert.equal(named("x"), "X");
	assert.equal(named("Xing"), undefined);
	assert.equal(named(" "), undefined);
});
