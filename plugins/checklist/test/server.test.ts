// The checklist kind on the server: making sets its steps and revision 1; Edit replaces the steps and bumps the
// revision; a Viewer reads them and can't set them.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, until } from "@earendil-works/pi-roam/v1";
import { type KindServer, kindServer, within } from "@earendil-works/pi-roam/v1/testing";
import { PlanKind, type Steps } from "../contract.ts";
import { checklistPlugin } from "../plugin.ts";
import checklistServer from "../server.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

const STEPS: Steps = [
	{ text: "Read the code", status: "active" },
	{ text: "Change it", status: "pending" },
];

let k: KindServer<typeof PlanKind>;
beforeEach(async () => {
	k = await kindServer({ name: checklistPlugin.name, root: ROOT, server: checklistServer }, PlanKind, context);
});
afterEach(() => k.close());

it("makes a checklist with its steps, at revision 1", async () => {
	const plan = await k.thingIn(k.pi, "Checklist", { steps: STEPS });
	const ann = await k.person("Ann");
	await k.role(k.pi, plan, { kind: "person", person: ann.person }, "viewer");
	await k.holding(ann, k.pi, plan, async (ref, ctx) => {
		await until(ref.steps!, (steps) => steps.length === 2, within("the steps", ctx));
		await until(ref.revision!, (revision) => revision === 1, within("the revision", ctx));
	});
});

it("replaces the steps for a Participant (Edit) and bumps the revision", async () => {
	const plan = await k.thingIn(k.pi, "Checklist", { steps: STEPS });
	const ann = await k.person("Ann");
	await k.role(k.pi, plan, { kind: "person", person: ann.person }, "participant");
	await k.holding(ann, k.pi, plan, async (ref, ctx) => {
		const next: Steps = [
			{ text: "Read the code", status: "done" },
			{ text: "Change it", status: "active" },
		];
		const { revision } = await ref.set!({ steps: next }, ctx);
		assert.equal(revision, 2);
		await until(ref.revision!, (current) => current === 2, within("the revision", ctx));
		await until(ref.steps!, (steps) => steps[0]?.status === "done", within("the steps", ctx));
	});
});

it("lets a Viewer read the steps and not set them", async () => {
	const plan = await k.thingIn(k.pi, "Checklist", { steps: STEPS });
	const ann = await k.person("Ann");
	await k.role(k.pi, plan, { kind: "person", person: ann.person }, "viewer");
	await k.holding(ann, k.pi, plan, async (ref, ctx) => {
		assert.equal(ref.set, undefined);
		await until(ref.steps!, (steps) => steps.length === 2, within("the steps", ctx));
	});
});
