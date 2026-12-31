// roam-test: plugins ../primitives
// The connections page, opened in two windows of one person, here twice on one page.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT, withTicks } from "@earendil-works/pi-roam/v1";
import { waitFor, within } from "@testing-library/dom";
import { useState } from "react";
import { BEARER } from "../added.ts";
import { ConnectionsKind, Mine } from "../contract.ts";
import type { ServiceId } from "../services.ts";
import { Connections } from "../web/page.tsx";
import type { Page } from "../web/route.ts";
import { drawnPage } from "./page.ts";

const FILE = JSON.stringify({ installed: { client_id: "a.apps.googleusercontent.com", client_secret: "s" } });

function paste(field: HTMLElement, text: string) {
	const clipboardData = new DataTransfer();
	clipboardData.setData("text", text);
	field.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
}

function drop(on: HTMLElement, file: File) {
	const dataTransfer = new DataTransfer();
	dataTransfer.items.add(file);
	on.dispatchEvent(new DragEvent("drop", { dataTransfer, bubbles: true, cancelable: true }));
}

/** The pages Connect opened, none of them real. */
let opened: { closed: boolean; opener: unknown; location: { href: string }; close(): void }[];
const realOpen = window.open;
beforeEach(() => {
	opened = [];
});
afterEach(() => {
	window.open = realOpen;
});

async function windows() {
	const page = await drawnPage({ as: "editor" });
	const open = () => {
		const tab = {
			closed: false,
			opener: null,
			location: { href: "" },
			close() {
				this.closed = true;
			},
		};
		opened.push(tab);
		return tab;
	};
	window.open = open as unknown as typeof window.open;
	const thing = await page.make(ConnectionsKind, { name: "Connections" });
	const Window = ({ name }: { readonly name: string }) => {
		const [at, setAt] = useState<Page>({ kind: "add" });
		return (
			<section aria-label={name} style={{ inlineSize: "60rem", display: "flex" }}>
				<Connections go={setAt} page={at} replace={setAt} />
			</section>
		);
	};
	const show = (one: boolean) =>
		page.render(
			<>
				{one ? <Window key="first" name="first" /> : null}
				<Window key="second" name="second" />
			</>,
		);
	show(true);
	const first = within(await page.screen.findByRole("region", { name: "first" }));
	const second = within(await page.screen.findByRole("region", { name: "second" }));
	await second.findByRole("button", { name: "Connect Gmail" });
	return { page: Object.assign(page, { thing }), first, second, close: () => show(false) };
}

it("offers what a pack brings on the first page, and asks for an address of one's own at once", async () => {
	const { first, page } = await windows();
	const connect = await first.findByRole("button", { name: "Connect gSales" });
	first.getByText("Customers, offers, invoices");
	first.getByRole("button", { name: "Connect LinkedIn" });
	first.getByRole("button", { name: "Connect X" });
	await page.user.click(connect);
	await first.findByRole("textbox", { name: "Address of your gSales" });
});

it("shows a person's own accounts and the place's in one list", async () => {
	const { first, page } = await windows();
	const added = (title: string) => ({
		service: `added-${title.toLowerCase()}` as ServiceId,
		title,
		url: `https://${title.toLowerCase()}.invalid/mcp`,
		from: "",
		signIn: "none" as const,
		header: BEARER,
	});
	await page.host.root(async (ctx) => (await ctx.get(Mine, {})).add(added("Diary"), ctx), BACKGROUND_CONTEXT);
	const row = (name: string) => first.findByRole("link", { name: new RegExp(`^${name}`) });
	await row("Diary");
	const only = first.getByRole("region", { name: "Only for you" });
	within(only).getByRole("link", { name: /^Diary/ });
	assert.equal(first.queryByRole("region", { name: "Shared with the team" }), null);
	const place = { workspace: page.team, thing: page.thing };
	await page.host.root(async (ctx) => {
		const held = withTicks(await ctx.get(ConnectionsKind.contract, place), "edit")!;
		return held.add(added("Wiki"), ctx);
	}, BACKGROUND_CONTEXT);
	await row("Wiki");
	await first.findByText("Wiki is connected.");
	within(first.getByRole("region", { name: "Shared with the team" })).getByRole("link", { name: /^Wiki/ });
	first.getByRole("button", { name: "Connect Gmail" });
});

/** From the first page to Google's sign-in, for the person alone. */
async function toGoogle({ page, first }: Pick<Awaited<ReturnType<typeof windows>>, "page" | "first">) {
	await page.user.click(first.getByRole("button", { name: "Connect Gmail" }));
	await first.findByText("Connect a Gmail account");
	assert.equal(first.getByRole("radio", { name: /Only me/ }).getAttribute("aria-checked"), "true");
	const next = first.getByRole("button", { name: "Continue" }) as HTMLButtonElement;
	assert.equal(next.disabled, true, "not without an address");
	await page.user.type(first.getByRole("textbox", { name: "Your Google address" }), "me@gmail.com");
	await page.user.click(next);
}

it("opens Google's page once the client's file is there, and only that window follows the sign-in", async () => {
	const { first, page, second } = await windows();
	await toGoogle({ page, first });
	const sheet = within(await page.screen.findByRole("dialog"));
	const go = sheet.getByRole("button", { name: "Continue to Google" }) as HTMLButtonElement;
	const field = () => sheet.getByRole("textbox");
	sheet.getByText("Once for me@gmail.com");
	const google = new URL((sheet.getByRole("link", { name: /Open Google/ }) as HTMLAnchorElement).href);
	assert.equal(google.pathname, "/auth/overview/personal");
	assert.equal(google.searchParams.get("authuser"), "me@gmail.com");
	await page.user.click(sheet.getByRole("button", { name: "Use one key for all accounts" }));
	sheet.getByRole("link", { name: /Create client/ });
	await page.user.click(sheet.getByRole("button", { name: "Make a key for me@gmail.com alone" }));
	drop(sheet.getByText("Drop the file here"), new File(["{}"], "other.json"));
	await sheet.findByText(/This isn't the key file from Google/);
	paste(field(), JSON.stringify({ web: {} }));
	await sheet.findByText(/is for a website/);
	assert.equal(go.disabled, true);
	paste(field(), FILE);
	await sheet.findByText("Key read");
	assert.equal(sheet.queryByText(/is for a website/), null);
	assert.equal(opened.length, 0, "nothing opens before the press");
	await page.user.click(go);

	await waitFor(() => assert.match(opened[0]?.location.href ?? "", /^https:\/\/accounts\.google\.com\//));
	assert.equal(opened.length, 1);
	await first.findByText(/Go on in the Google window/);
	assert.equal(second.queryByText(/Go on in/), null, "the other window doesn't take it up");
	second.getByRole("button", { name: "Connect Gmail" });
	await page.user.click(first.getByRole("button", { name: "Cancel" }));
	await first.findByRole("button", { name: "Continue" });
	assert.equal(first.queryByRole("alert"), null, "cancelling isn't an error");
});

it("asks for the ID of an app at Microsoft once, says what is wrong with it, and opens Microsoft's page", async () => {
	const { first, page } = await windows();
	await page.user.click(first.getByRole("button", { name: "Connect Outlook" }));
	await first.findByText("Connect an Outlook account");
	await page.user.type(first.getByRole("textbox"), "me@outlook.com");
	await page.user.click(first.getByRole("button", { name: "Continue" }));
	const sheet = within(await page.screen.findByRole("dialog"));
	const go = sheet.getByRole("button", { name: "Continue to Microsoft" }) as HTMLButtonElement;
	const field = sheet.getByRole("textbox");
	sheet.getByText("http://localhost");
	paste(field, "x");
	assert.equal(go.disabled, true);
	await page.user.type(field, "Q~8secret-value-that-is-no-application-id");
	await sheet.findByRole("alert");
	await page.user.clear(field);
	await page.user.type(field, "11111111-2222-3333-4444-555555555555");
	assert.equal(sheet.queryByRole("alert"), null);
	await page.user.click(go);
	await waitFor(() =>
		assert.match(opened[0]?.location.href ?? "", /^https:\/\/login\.microsoftonline\.com\/common\//),
	);
	const { searchParams } = new URL(opened[0]!.location.href);
	assert.equal(searchParams.get("login_hint"), "me@outlook.com");
	await first.findByText(/Go on in the Microsoft window/);
	await page.user.click(first.getByRole("button", { name: "Cancel" }));

	await page.user.click(first.getByRole("button", { name: "Back" }));
	await page.user.click(await first.findByRole("button", { name: "Connect Microsoft Entra ID" }));
	await first.findByText(/administrator/);
});

it("says why a sign-in didn't work, and clears it with the next try", async () => {
	const { first, page } = await windows();
	const connect = async () => {
		const field = await page.screen.findByRole("textbox", { name: "or paste its contents" });
		paste(field, FILE);
		await page.user.click(await page.screen.findByRole("button", { name: "Continue to Google" }));
		await first.findByRole("button", { name: "Page didn't load at the end?" });
	};
	await toGoogle({ page, first });
	await connect();
	await page.user.click(first.getByRole("button", { name: "Page didn't load at the end?" }));
	await page.user.type(first.getByRole("textbox", { name: "Paste its address" }), "https://example.com/");
	await page.user.click(first.getByRole("button", { name: "Continue" }));
	await first.findByText("That wasn't the address of the last page.");
	await page.user.click(first.getByRole("button", { name: "Try again" }));
	await connect();
	assert.equal(first.queryByText("That wasn't the address of the last page."), null);
	await page.user.click(first.getByRole("button", { name: "Cancel" }));
});

it("goes on after the window that started it is closed, and tells the one still open how it ended", async () => {
	sessionStorage.clear();
	const { close, first, page, second } = await windows();
	await toGoogle({ page, first });
	paste(await page.screen.findByRole("textbox", { name: "or paste its contents" }), FILE);
	await page.user.click(await page.screen.findByRole("button", { name: "Continue to Google" }));
	await waitFor(() => assert.match(opened[0]?.location.href ?? "", /^https:\/\/accounts\.google\.com\//));
	const { searchParams } = new URL(opened[0]!.location.href);
	close();
	await waitFor(() => assert.equal(page.screen.queryByRole("region", { name: "first" }), null));
	assert.equal(opened[0]!.closed, false, "the page at Google stays");
	const back = new URL(searchParams.get("redirect_uri")!);
	back.search = new URLSearchParams({ error: "access_denied", state: searchParams.get("state")! }).toString();
	await fetch(back, { mode: "no-cors" });
	await second.findByText("Gmail isn't connected. You didn't allow it on that page.");
	await page.user.click(second.getByRole("button", { name: "Try again" }));
	await second.findByText("Connect a Gmail account");
	second.getByText("You didn't allow it on that page.");
});

it("tells whoever isn't an admin that one has to switch it on", async () => {
	const { first, page } = await windows();
	await page.user.click(await first.findByRole("button", { name: "Create own" }));
	const sheet = within(await page.screen.findByRole("dialog"));
	await sheet.findByText(/An Admin of this Pi can switch it on/);
	assert.equal(sheet.queryByRole("switch"), null);
	assert.equal(sheet.queryByRole("textbox"), null, "no prompt that leads nowhere");
});
