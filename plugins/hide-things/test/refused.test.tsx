// A save the server refuses: the switch goes back, and the dialog says why.
// roam-test: plugins ../primitives
import assert from "node:assert/strict";
import { it } from "node:test";
import { invalid } from "@earendil-works/pi-roam/v1";
import { MyPreferences } from "@earendil-works/pi-roam/v1/preferences";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import primitivesWeb from "../../primitives/web.tsx";
import { ChooseRow } from "../choose-row.tsx";

it("shows an entry again when hiding it wasn't saved", async () => {
	const page = await componentPage({
		as: "owner",
		builtIns: ["things", "preferences", "backup"],
		facets: [{ name: "jalco.primitives", facet: primitivesWeb }],
	});
	page.render(<ChooseRow />);
	await page.user.click(await page.screen.findByRole("button", { name: /Choose what shows here/ }));
	const backup = await page.screen.findByRole("switch", { name: "Backup" });
	page.calls.refuse(MyPreferences, "set", invalid("args", "The disk is full"));
	await page.user.click(backup);
	await waitFor(() => assert.match(document.querySelector('[data-primitive="dialog-footer"]')?.textContent ?? "", /disk is full/));
	assert.equal(backup.getAttribute("aria-checked"), "true");
	await page.user.click(backup);
	await page.screen.findByText("1 hidden");
	assert.equal(backup.getAttribute("aria-checked"), "false");
});
