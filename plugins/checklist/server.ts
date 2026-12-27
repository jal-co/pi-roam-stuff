// The checklist kind on the server: its steps and revision, one stored value per checklist that the base keeps,
// versions and retires with it, and what a checklist is for one caller (the things layer admits; nothing here checks a
// caller).
import { defineFacet, int } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { PlanKind, Steps } from "./contract.ts";
import { checklistPlugin } from "./plugin.ts";

/** A checklist's steps: none until made. */
const PlanSteps = checklistPlugin.thingValue(PlanKind, "steps", {
	version: 1,
	schema: Steps,
	empty: [],
});

/** A checklist's revision: 0 until made, one more on every `set`. */
const PlanRevision = checklistPlugin.thingValue(PlanKind, "revision", { version: 1, schema: int(), empty: 0 });

export default defineFacet((host) => {
	thingServer(host, PlanKind, {
		values: [PlanSteps, PlanRevision],
		making: async ({ thing, input }, ctx) => {
			await PlanSteps.start(thing, input.steps, ctx);
			await PlanRevision.start(thing, 1, ctx);
		},
		implement: ({ thing, self }) => {
			const steps = PlanSteps.at(self, thing);
			const revision = PlanRevision.at(self, thing);
			return {
				steps: () => steps.value,
				revision: () => revision.value,
				set: async ({ steps: next }, ctx) => {
					await steps.update(() => next, ctx);
					await revision.update((current) => current + 1, ctx);
					return { revision: revision.value.value };
				},
			};
		},
	});
});
