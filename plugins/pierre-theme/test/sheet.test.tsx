// roam-test: plugins ../primitives
// A page that is open while the theme changes takes the new rules, and one with dark from the device gets dark's own.
import assert from "node:assert/strict";
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { renewSheet } from "../sheet.ts";

it("renews the sheet an open page adopted, in its place", async () => {
	const page = await componentPage({ builtIns: ["things", "chrome", "commands", "preferences", "sessions", "transcript", "mentions", "layout", "coding"] });
	page.render(<button data-primitive="button" data-variant="outline" type="button">No</button>);
	const old = new CSSStyleSheet();
	old.replaceSync("@layer primitives.base, primitives.theme; @layer primitives.theme { [data-primitive=button] { border-radius: 1px; } }");
	const other = new CSSStyleSheet();
	other.replaceSync("p { margin: 0; }");
	document.adoptedStyleSheets = [old, other];
	renewSheet();
	assert.deepEqual([...document.adoptedStyleSheets], [old, other]);
	assert.equal(other.cssRules.length, 1);
	assert.ok(old.cssRules.length > 10);
});
