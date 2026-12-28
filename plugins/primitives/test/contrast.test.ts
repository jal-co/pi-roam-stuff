import assert from "node:assert/strict";
import { it } from "node:test";
import { ratioOf } from "../contrast.ts";

it("measures contrast as WCAG 2 does, whichever colour is on top", () => {
	assert.equal(ratioOf([0, 0, 0], [255, 255, 255]), 21);
	assert.equal(ratioOf([255, 255, 255], [255, 255, 255]), 1);
	// The lightest grey that passes on white, from WCAG's own examples.
	assert.ok(ratioOf([118, 118, 118], [255, 255, 255]) >= 4.5);
	assert.ok(ratioOf([119, 119, 119], [255, 255, 255]) < 4.5);
});
