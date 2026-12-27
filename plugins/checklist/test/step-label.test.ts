// The active form matches Claude Code's task-list behavior: show present-tense wording only for the active step.
import assert from "node:assert/strict";
import { it } from "node:test";
import { stepLabel } from "../step-label.ts";

it("shows activeForm only while a step is active", () => {
	const step = { text: "Read the code", activeForm: "Reading the code" };
	assert.equal(stepLabel({ ...step, status: "active" }), "Reading the code");
	assert.equal(stepLabel({ ...step, status: "pending" }), "Read the code");
	assert.equal(stepLabel({ ...step, status: "done" }), "Read the code");
});

it("falls back to the step text without an activeForm", () => {
	assert.equal(stepLabel({ text: "Read the code", status: "active" }), "Read the code");
});
