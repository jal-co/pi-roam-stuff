// The checklist kind (`jalco.checklist.plan`): a short list of steps an agent keeps current while it works, living in its
// session. Read sees the steps and their revision; Edit changes them and includes Read. An Editor of a place may make
// one there. Data only: every facet imports it.
import {
	agentTool,
	arr,
	described,
	editor,
	type IdOf,
	int,
	method,
	obj,
	oneOf,
	opt,
	participant,
	type Static,
	str,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { checklistPlugin } from "./plugin.ts";

/** A step's state: still to do, being done now, or finished. */
export const StepStatus = oneOf("pending", "active", "done");
export type StepStatus = Static<typeof StepStatus>;

/** One step: what gets done, where it stands, and the optional present-tense label shown while it is active. */
export const Step = obj({
	text: described(str({ min: 1, max: 300 }), "The step, in a few words."),
	status: described(StepStatus, "`pending`: still to do. `active`: being done now. `done`: finished."),
	activeForm: opt(
		described(
			str({ min: 1, max: 300 }),
			"Optional present-tense label shown only while active, such as `Reading the code`.",
		),
	),
});
export type Step = Static<typeof Step>;

/** A whole checklist: its steps, in the order they are done. */
export const Steps = arr(Step, { max: 50 });
export type Steps = Static<typeof Steps>;

/** A checklist's one view (`jalco.checklist.plan`). */
export const PlanView = checklistPlugin.view("plan");

/** A checklist: its steps and how many times they were set. */
export const PlanKind = checklistPlugin.thing("plan", {
	version: 1,
	make: { atLeast: editor },
	input: obj({ steps: Steps }),
	state: { steps: Steps, revision: int() },
	methods: {
		/** Replaces every step; answers the checklist's new revision. */
		set: method(obj({ steps: Steps }), obj({ revision: int() })),
	},
	ticks: {
		read: { label: messages.message("tickRead"), gives: ["steps", "revision"], atLeast: viewer },
		edit: { label: messages.message("tickEdit"), gives: ["read", "set"], atLeast: participant },
	},
});

/** A checklist's id. */
export type PlanId = IdOf<typeof PlanKind>;

/** A checklist's id as a schema. */
export const PlanId = str<PlanId>();

/** The agents' tools that set and read a session's checklist, as the transcript and the worker name them. */
export const UPDATE_TOOL = agentTool(PlanKind.name, "update");
export const LIST_TOOL = agentTool(PlanKind.name, "list");

/** What the list tool answers: the current steps, or an empty revision-zero snapshot before the first update. */
export const Listed = obj({ revision: int(), steps: Steps, done: int(), total: int() });
export type Listed = Static<typeof Listed>;

/** What the update tool answers the model: the checklist's id and revision, and how far it got. */
export const Updated = obj({ plan: PlanId, revision: int(), done: int(), total: int() });
export type Updated = Static<typeof Updated>;

/**
 * What a call of the update tool keeps in its details (while it runs and in its result): the checklist as the call set
 * it, so its card still shows it if the checklist is gone later.
 */
export const UpdatedDetails = obj({ plan: PlanId, revision: int(), steps: Steps });
export type UpdatedDetails = Static<typeof UpdatedDetails>;

/**
 * What a settled script's call of the update tool keeps as its subject (its details are gone then): enough for its
 * card to know whether it is the newest update, and how far it got.
 */
export const UpdatedSubject = obj({ plan: PlanId, revision: int(), done: int(), total: int() });
export type UpdatedSubject = Static<typeof UpdatedSubject>;
