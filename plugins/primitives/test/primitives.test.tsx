// What the parts promise a plugin that draws them bare: Back, Escape, the focus, the keyboard, the names a screen reader
// reads, and whose look wins.
import assert from "node:assert/strict";
import { it } from "node:test";
import { PHONE } from "@earendil-works/pi-roam/v1/testing";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { screen, waitFor } from "@testing-library/dom";
import { type ReactElement, useState } from "react";
import { Button, Dialog, Menu, Tabs } from "../primitives.web.ts";

async function drawn(what: ReactElement) {
	const page = await componentPage({ builtIns: ["things"] });
	page.render(what);
	await waitFor(() => assert.ok(document.querySelector("#root button, [role=dialog] button")));
	return page;
}

function Rename({ busy = false, onClosed }: { readonly busy?: boolean; readonly onClosed?: () => void }) {
	const [open, setOpen] = useState(false);
	const close = () => {
		setOpen(false);
		onClosed?.();
	};
	return (
		<>
			<button onClick={() => setOpen(true)} type="button">
				Rename
			</button>
			<button type="button">Behind</button>
			{open ? (
				<Dialog.Root busy={busy} onClose={close}>
					<Dialog.Content>
						<Dialog.Title>Rename the map</Dialog.Title>
						<Dialog.Description>Everyone sees the new name.</Dialog.Description>
						<input aria-label="Name" />
						<Dialog.Close>Cancel</Dialog.Close>
					</Dialog.Content>
				</Dialog.Root>
			) : null}
		</>
	);
}

const dialog = () => screen.queryByRole("dialog", { name: "Rename the map" });
const opener = () => screen.getByRole("button", { name: "Rename" });
const focused = (element: Element) =>
	waitFor(() => assert.ok(document.activeElement === element, document.activeElement?.outerHTML));
const gone = () => waitFor(() => assert.ok(dialog() === null));

it("closes a dialog on Back, stays on the page and returns the focus", async () => {
	let closed = 0;
	const page = await drawn(<Rename onClosed={() => (closed += 1)} />);
	const address = location.href;
	await page.user.click(opener());
	const shown = await screen.findByRole("dialog", { name: "Rename the map" });
	assert.equal(
		document.getElementById(shown.getAttribute("aria-describedby")!)?.textContent,
		"Everyone sees the new name.",
	);
	history.back();
	await gone();
	await waitFor(() => assert.equal(closed, 1));
	assert.equal(location.href, address);
	await focused(opener());
	await page.user.click(opener());
	assert.ok(await screen.findByRole("dialog"), "it opens again");
});

it("closes a dialog on Escape, on its button and on a press outside", async () => {
	const page = await drawn(<Rename />);
	// Out of the middle, where the press on the overlay lands.
	theme('[data-primitive="dialog-content"] { inset-block-start: 20%; }');
	for (const leave of [
		() => page.user.keyboard("{Escape}"),
		() => page.user.click(screen.getByRole("button", { name: "Cancel" })),
		() => page.user.click(document.querySelector('[data-primitive="dialog-overlay"]')!),
	]) {
		await page.user.click(opener());
		await screen.findByRole("dialog");
		await leave();
		await gone();
		await focused(opener());
	}
});

it("keeps a busy dialog open on Escape and lets Back close it", async () => {
	const page = await drawn(<Rename busy />);
	await page.user.click(opener());
	await screen.findByRole("dialog");
	await page.user.keyboard("{Escape}");
	await page.user.click(screen.getByRole("button", { name: "Cancel" }));
	assert.ok(dialog());
	history.back();
	await gone();
});

it("keeps Tab inside a dialog", async () => {
	const page = await drawn(<Rename />);
	await page.user.click(opener());
	const shown = await screen.findByRole("dialog");
	await focused(screen.getByRole("textbox", { name: "Name" }));
	for (let presses = 0; presses < 4; presses += 1) {
		await page.user.tab();
		assert.ok(shown.contains(document.activeElement));
	}
});

function Sorts({ onPick, onAct }: { readonly onPick: (value: string) => void; readonly onAct?: () => void }) {
	return (
		<Menu.Root>
			<Menu.Trigger>Sort</Menu.Trigger>
			<Menu.Content>
				<Menu.RadioGroup onValueChange={onPick} value="new">
					<Menu.RadioItem value="new">Newest</Menu.RadioItem>
					<Menu.RadioItem value="old">Oldest</Menu.RadioItem>
				</Menu.RadioGroup>
				<Menu.Separator />
				<Menu.Item disabled>Unavailable</Menu.Item>
				<Menu.Item onSelect={onAct}>Rename it</Menu.Item>
			</Menu.Content>
		</Menu.Root>
	);
}

it("runs a menu by keyboard and returns the focus", async () => {
	const picked: string[] = [];
	const page = await drawn(<Sorts onPick={(value) => picked.push(value)} />);
	const trigger = screen.getByRole("button", { name: "Sort" });
	trigger.focus();
	await page.user.keyboard("{Enter}");
	await focused(await screen.findByRole("menuitemradio", { name: "Newest", checked: true }));
	await page.user.keyboard("o");
	await focused(screen.getByRole("menuitemradio", { name: "Oldest", checked: false }));
	await page.user.keyboard("{ArrowDown}");
	await focused(screen.getByRole("menuitem", { name: "Rename it" }));
	await page.user.keyboard("{ArrowUp}");
	await focused(screen.getByRole("menuitemradio", { name: "Oldest" }));
	await page.user.keyboard("{Enter}");
	await waitFor(() => assert.ok(screen.queryByRole("menu") === null));
	assert.deepEqual(picked, ["old"]);
	await focused(trigger);
});

it("closes a menu on Back", async () => {
	history.pushState(history.state, "", "#further");
	const page = await drawn(<Sorts onPick={() => {}} />);
	await page.user.click(screen.getByRole("button", { name: "Sort" }));
	await screen.findByRole("menu");
	history.back();
	await waitFor(() => assert.ok(screen.queryByRole("menu") === null));
});

function MenuThenDialog() {
	const [open, setOpen] = useState(false);
	return (
		<>
			<Sorts onAct={() => setOpen(true)} onPick={() => {}} />
			{open ? (
				<Dialog.Root onClose={() => setOpen(false)}>
					<Dialog.Content>
						<Dialog.Title>Rename the map</Dialog.Title>
						<input aria-label="Name" />
					</Dialog.Content>
				</Dialog.Root>
			) : null}
		</>
	);
}

it("opens a dialog from a menu's item, and returns the focus to the menu's button", async () => {
	const page = await drawn(<MenuThenDialog />);
	const trigger = screen.getByRole("button", { name: "Sort" });
	await page.user.click(trigger);
	await page.user.click(await screen.findByRole("menuitem", { name: "Rename it" }));
	await focused(await screen.findByRole("textbox", { name: "Name" }));
	await page.user.keyboard("{Escape}");
	await gone();
	await focused(trigger);
});

function Views() {
	const [value, setValue] = useState("map");
	return (
		<Tabs.Root onValueChange={setValue} value={value}>
			<Tabs.List aria-label="View">
				<Tabs.Trigger value="map">Map</Tabs.Trigger>
				<Tabs.Trigger disabled value="off">
					Off
				</Tabs.Trigger>
				<Tabs.Trigger value="list">List</Tabs.Trigger>
			</Tabs.List>
			<Tabs.Content value="map">The map</Tabs.Content>
			<Tabs.Content value="list">The list</Tabs.Content>
		</Tabs.Root>
	);
}

it("moves through tabs with the arrows, past a disabled one", async () => {
	const page = await drawn(<Views />);
	await page.user.click(screen.getByRole("tab", { name: "Map", selected: true }));
	await page.user.keyboard("{ArrowRight}");
	await focused(await screen.findByRole("tab", { name: "List", selected: true }));
	assert.equal(screen.getByRole("tabpanel", { name: "List" }).textContent, "The list");
	await page.user.keyboard("{ArrowRight}");
	await focused(await screen.findByRole("tab", { name: "Map", selected: true }));
});

/** A theme's sheet, adopted as Pierre Dark does it. */
function theme(rules: string) {
	const sheet = new CSSStyleSheet();
	sheet.replaceSync(`@layer primitives.base, primitives.theme; @layer primitives.theme { ${rules} }`);
	document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}
const styleOf = (name: string) => getComputedStyle(screen.getByRole("button", { name }));

it("looks like Pi Roam without a theme, and as the theme says with one", async () => {
	await drawn(<Button>Save</Button>);
	const probe = document.createElement("i");
	probe.style.background = "var(--semantic-color-background-fill-primary)";
	document.body.append(probe);
	assert.equal(styleOf("Save").backgroundColor, getComputedStyle(probe).backgroundColor);
	theme('[data-primitive="button"][data-variant="primary"] { background: rgb(1, 2, 3); }');
	assert.equal(styleOf("Save").backgroundColor, "rgb(1, 2, 3)");
});

it("lets a plugin's own layout win over the theme", async () => {
	theme('[data-primitive="button"][data-size="medium"] { inline-size: 90px; border-radius: 9px; }');
	const sheet = new CSSStyleSheet();
	sheet.replaceSync(".wide { width: 300px; }");
	document.adoptedStyleSheets = [sheet, ...document.adoptedStyleSheets];
	await drawn(<Button className="wide">Save</Button>);
	assert.equal(styleOf("Save").width, "300px");
	assert.equal(styleOf("Save").borderRadius, "9px");
});

it("keeps the first line of a dialog without a header off its edge, whatever a theme gives the body", async () => {
	theme('[data-primitive="dialog-body"] { padding: 0 16px 16px; }');
	await drawn(
		<Dialog.Root onClose={() => {}}>
			<Dialog.Content aria-describedby={undefined} closeLabel="Close">
				<Dialog.Title style={{ position: "absolute" }}>Request</Dialog.Title>
				<Dialog.Body>
					<p style={{ margin: 0 }}>Asked just now</p>
					<button type="button">Yes</button>
				</Dialog.Body>
			</Dialog.Content>
		</Dialog.Root>,
	);
	const line = (await screen.findByText("Asked just now")).getBoundingClientRect();
	const dialog = screen.getByRole("dialog").getBoundingClientRect();
	assert.ok(line.top - dialog.top >= 12, `${line.top - dialog.top}px`);
});

it("keeps targets big enough for a finger under a theme's smaller sizes", async () => {
	const page = await componentPage({ builtIns: ["things"], viewport: PHONE });
	theme(
		'[data-primitive="button"] { block-size: 20px; } [data-primitive="button"][data-icon-only] { inline-size: 20px; }',
	);
	page.render(
		<Button aria-label="Close" iconOnly size="small">
			x
		</Button>,
	);
	const box = (await screen.findByRole("button", { name: "Close" })).getBoundingClientRect();
	assert.deepEqual([box.width, box.height], [44, 44]);
});

it("names a part drawn as another element, and a button as a button", async () => {
	await drawn(
		<>
			<Button asChild variant="ghost">
				<a href="#help">Help</a>
			</Button>
			<Menu.Root>
				<Menu.Trigger asChild>
					<Button>More</Button>
				</Menu.Trigger>
			</Menu.Root>
		</>,
	);
	const link = screen.getByRole("link", { name: "Help" });
	assert.deepEqual([link.dataset.primitive, link.dataset.variant], ["button", "ghost"]);
	const more = screen.getByRole("button", { name: "More" });
	assert.deepEqual([more.dataset.primitive, more.getAttribute("aria-haspopup")], ["button", "menu"]);
});
