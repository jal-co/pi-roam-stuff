// Pi's question before an act.
// roam-test: plugins ../primitives
import assert from "node:assert/strict";
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { ConfirmSheet } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import primitivesWeb from "../../primitives/web.tsx";

it("keeps a failed confirmation open with the reason, and Back closes it", async () => {
	const page = await componentPage({ builtIns: ["things"], facets: [{ name: "jalco.primitives", facet: primitivesWeb }] });
	let closed = 0;
	let tries = 0;
	page.render(
		<ConfirmSheet
			act="Delete"
			onClose={() => {
				closed += 1;
			}}
			onConfirm={async () => {
				tries += 1;
				throw new Error("The disk is full");
			}}
			text="It can't be undone."
			title="Delete the map?"
		/>,
	);
	await page.user.click(await page.screen.findByRole("button", { name: "Delete" }));
	await waitFor(() =>
		assert.ok(document.querySelector("[data-things-confirm]")?.textContent?.includes("disk is full")),
	);
	assert.equal(tries, 1);
	assert.equal(closed, 0);
	history.back();
	await waitFor(() => assert.equal(closed, 1));
});
