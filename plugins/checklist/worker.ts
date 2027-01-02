// The checklist kind on a session's worker: the agents' `update` tool, which sets the session's checklist.
import {
	type Ctx,
	checkValue,
	defineFacet,
	described,
	forbidden,
	idOf,
	obj,
	type PiRoamPrincipal,
	ThingsList,
	until,
	Workspace,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { chord, defineExtension, hook, ToolTask } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	getThingWith,
	HarnessPlugins,
	makeAsAgents,
	type SessionObjects,
	thingTools,
} from "@earendil-works/pi-roam/v1/worker/harness";
import {
	LIST_TOOL,
	type Listed,
	Listed as ListedSchema,
	type PlanId,
	PlanKind,
	Steps,
	UPDATE_TOOL,
	type Updated,
	type UpdatedDetails,
	Updated as UpdatedSchema,
	type UpdatedSubject,
} from "./contract.ts";
import { checklistPlugin } from "./plugin.ts";
import { ASK_FOR_LIST, needsList } from "./reminder.ts";

const DESCRIPTION =
	"Checklists: a short list of steps you keep current while you work, shown to the person in the conversation.";

const INSTRUCTIONS =
	`Work of several steps has a checklist, set with ${UPDATE_TOOL}: every step in order, each \`pending\`, \`active\` or ` +
	"`done`, in a few words, with an optional `activeForm` shown only while it is active (`Reading the code`). A " +
	"question or a quick look needs none. Call it in the same message as the work it announces, never in a message of " +
	"its own: once with the first step, and again as each step starts or finishes. Every call replaces the whole list, " +
	"so leave out a step that is no longer needed. Before your last answer, nothing in it is left `active` or " +
	`\`pending\` that you won't come back to. ${LIST_TOOL} reads the list when you resume work or are unsure of it.`;

/** The name a session's checklist gets when first made. */
const NAME = "Checklist";

export default defineFacet((_host, self) => {
	self.contribute(HarnessPlugins, [defineExtension({ name: checklistPlugin.id("update"), tools: [update()] })]);
	thingTools(self, PlanKind, {
		description: DESCRIPTION,
		instructions: INSTRUCTIONS,
		tools: ({ here }) => [list(here)],
		hooks: REMINDER,
	});
});

/**
 * The hook that asks for a list with a result of long work that has none (`reminder.ts`), where the agent has the tool to
 * make one: a subagent hasn't.
 */
const REMINDER = [
	hook(ToolTask, {
		afterTool: async (call, result, api, context) => {
			const read = (cursor: never) => api.entries({ order: "descending" }, 50, cursor, context);
			if (!(await needsList(call, read))) return undefined;
			const { tools } = await api.agent(context);
			if (!tools.some(({ name }) => name === UPDATE_TOOL)) return undefined;
			return { ...result, output: [...(result.output ?? []), { type: "text", text: `\n\n${ASK_FOR_LIST}` }] };
		},
	}),
];

/** The agents' tool: sets the session's checklist of steps and where each one stands. */
function update() {
	return defineTool({
		// Offered to the model itself, not only to scripts, so the rule in its description is read at every request. A
		// direct tool keeps the name it is given.
		name: UPDATE_TOOL,
		direct: true,
		// The list is the session's one: a subagent's would replace the main agent's.
		scope: "main",
		description:
			"Sets the checklist the person watches to see what you are doing. Required for work of several steps, not for " +
			"a question or a quick look. Call it in the same message as your next tool call, as the work starts and as " +
			"each step starts or finishes. Every call replaces the whole list. Keep each step to a few plain words.",
		parameters: obj({
			steps: described(Steps, "Every step of the checklist, in order: the ones still to do and the ones done."),
		}),
		structuredOutputSchema: UpdatedSchema,
		subject: (_args, outcome) => {
			const said =
				outcome === undefined || checkValue(UpdatedSchema, outcome.structuredOutput) !== undefined
					? undefined
					: (outcome.structuredOutput as Updated);
			if (said === undefined) return {};
			const subject: UpdatedSubject = {
				plan: said.plan,
				revision: said.revision,
				done: said.done,
				total: said.total,
			};
			return { ...subject };
		},
		execute: async ({ steps }, api, context) => {
			const set = await chord(async (ctx) => {
				if (ctx.principal?.kind !== "worker") throw forbidden("checklist: a session's agents only");
				// A session's id is its workspace's.
				const session = ctx.principal.session as string as WorkspaceId;
				const here = await ctx.get(Workspace, { workspace: session });
				const found = await ownPlan(session, ctx);
				if (found === undefined) {
					const plan = await makeAsAgents(here, session, PlanKind, { name: NAME, input: { steps } }, ctx);
					const ref = await getThingWith(PlanKind, plan, "edit", ctx);
					return { plan, revision: ref.revision.value, steps: ref.steps.value };
				}
				const ref = await getThingWith(PlanKind, found, "edit", ctx);
				const { revision } = await ref.set({ steps }, ctx);
				return { plan: found, revision, steps: ref.steps.value };
			}, context);

			const details: UpdatedDetails = { plan: set.plan, revision: set.revision, steps: set.steps };
			const done = set.steps.filter((step) => step.status === "done").length;
			const out: Updated = { plan: set.plan, revision: set.revision, done, total: set.steps.length };
			await api.details(details, context);
			return { ...answered(out), details };
		},
	});
}

/** The agents' readback tool: the current checklist, or an empty snapshot before the first update. */
function list(here: SessionObjects["here"]) {
	return defineTool({
		name: "list",
		description:
			"Reads the session's current checklist, including every step and its status. Before the first update, " +
			"answers an empty checklist at revision 0.",
		parameters: obj({}),
		structuredOutputSchema: ListedSchema,
		execute: async (_args, _api, context) => {
			const out: Listed = await chord(async (ctx) => {
				const session = here.info.value.workspace;
				const found = await ownPlan(session, ctx);
				if (found === undefined) return { revision: 0, steps: [], done: 0, total: 0 };
				const ref = await getThingWith(PlanKind, found, "read", ctx);
				const steps = ref.steps.value;
				return {
					revision: ref.revision.value,
					steps,
					done: steps.filter((step) => step.status === "done").length,
					total: steps.length,
				};
			}, context);
			return answered(out);
		},
	});
}

/** The newest checklist that lives in `session` itself, if it has one. */
async function ownPlan(session: WorkspaceId, ctx: Ctx<PiRoamPrincipal>): Promise<PlanId | undefined> {
	const { list } = await ctx.get(ThingsList, { workspace: session, kind: PlanKind.name, from: "" });
	const { rows } = await until(list, () => true, ctx);
	const row = rows.at(-1);
	return row === undefined ? undefined : idOf(PlanKind, row);
}
