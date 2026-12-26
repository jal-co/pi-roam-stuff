// Pi's controls as a plugin places them, drawn by this one: what each says and does stays the same.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { CheckRow, InputRow, PickRow, SearchField, SwitchRow } from "@earendil-works/pi-roam/v1/web";
import kitWeb from "../../kit/web.tsx";
import controlsWeb from "../web.tsx";

// Radix listens through `EventTarget.prototype`, which is Node's here and refuses the page's elements.
globalThis.EventTarget = document.defaultView!.EventTarget;

let page: PageStandIns;
beforeEach(async () => {
	page = await pageStandIns(
		{
			builtIns: ["things"],
			facets: [
				{ name: "jalco.kit", facet: kitWeb },
				{ name: "jalco.pi-controls", facet: controlsWeb },
			],
		},
		context,
	);
});
afterEach(() => page.close(context));

const OPTIONS = [
	{ value: "a", label: "First" },
	{ value: "b", label: "Second" },
] as const;

it("draws the rows with the kit, and each tells its plugin of a change", async () => {
	const said: unknown[] = [];
	page.render(
		<>
			<SwitchRow checked={false} description="Of each session" label="Sounds" onChange={(on) => said.push(on)} />
			<CheckRow checked label="Weekly" onChange={(on) => said.push(on)} />
			<InputRow label="Address" onChange={(text) => said.push(text)} onSubmit={() => said.push("sent")} value="" />
			<PickRow label="Detail" onPick={(value) => said.push(value)} options={OPTIONS} value="a" />
			<SwitchRow checked label="Only read" />
		</>,
	);
	const sounds = await page.screen.findByRole("switch", { name: "Sounds" });
	assert.ok(sounds.closest('[data-ui="kit"]') !== null);
	await page.user.click(sounds);
	await page.user.click(page.screen.getByRole("checkbox", { name: "Weekly" }));
	await page.user.type(page.screen.getByRole("textbox", { name: "Address" }), "x{Enter}");
	await page.user.click(page.screen.getByRole("button", { name: "Detail First" }));
	await page.user.click(await page.screen.findByRole("menuitemradio", { name: "Second" }));
	assert.deepEqual(said, [true, false, "x", "sent", "b"]);
	assert.ok(page.screen.getByRole("switch", { name: "Only read" }).hasAttribute("disabled"));
});

it("clears a search with its button and with Escape", async () => {
	const said: string[] = [];
	page.render(<SearchField clearLabel="Clear" onChange={(text) => said.push(text)} placeholder="Search" value="abc" />);
	await page.user.click(await page.screen.findByRole("button", { name: "Clear" }));
	await page.user.type(page.screen.getByRole("textbox", { name: "Search" }), "{Escape}");
	assert.deepEqual(said, ["", ""]);
});
