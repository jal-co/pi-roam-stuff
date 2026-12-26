// Pi's question before an act. In a file of its own: Radix's dialogs work in a file's first page only.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { ConfirmSheet } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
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

it("keeps a failed confirmation open with the reason, and Back closes it", async () => {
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
	await waitFor(() => assert.ok(document.querySelector("[data-things-confirm]")?.textContent?.includes("disk is full")));
	assert.equal(tries, 1);
	assert.equal(closed, 0);
	page.back();
	await waitFor(() => assert.equal(closed, 1));
});
