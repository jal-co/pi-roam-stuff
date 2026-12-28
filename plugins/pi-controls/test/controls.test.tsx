// Pi's controls as a plugin places them, drawn by this one: what each says and does stays the same.
// roam-test: plugins ../primitives
import assert from "node:assert/strict";
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { CheckRow, InputRow, PickRow, SearchField, SwitchRow } from "@earendil-works/pi-roam/v1/web";
import primitivesWeb from "../../primitives/web.tsx";

const opened = () => componentPage({ builtIns: ["things"], facets: [{ name: "jalco.primitives", facet: primitivesWeb }] });

const OPTIONS = [
	{ value: "a", label: "First" },
	{ value: "b", label: "Second" },
] as const;

it("draws the rows with the shared parts, and each tells its plugin of a change", async () => {
	const page = await opened();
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
	assert.ok(sounds.dataset.primitive === "switch");
	await page.user.click(sounds);
	await page.user.click(page.screen.getByRole("checkbox", { name: "Weekly" }));
	await page.user.type(page.screen.getByRole("textbox", { name: "Address" }), "x");
	await page.user.keyboard("{Enter}");
	await page.user.click(page.screen.getByRole("button", { name: "Detail First" }));
	await page.user.click(await page.screen.findByRole("menuitemradio", { name: "Second" }));
	assert.deepEqual(said, [true, false, "x", "sent", "b"]);
	assert.ok((await page.screen.findByRole("switch", { name: "Only read" })).hasAttribute("disabled"));
});

it("clears a search with its button and with Escape", async () => {
	const page = await opened();
	const said: string[] = [];
	page.render(<SearchField clearLabel="Clear" onChange={(text) => said.push(text)} placeholder="Search" value="abc" />);
	await page.user.click(await page.screen.findByRole("button", { name: "Clear" }));
	await page.user.click(page.screen.getByRole("textbox", { name: "Search" }));
	await page.user.keyboard("{Escape}");
	assert.deepEqual(said, ["", ""]);
});
