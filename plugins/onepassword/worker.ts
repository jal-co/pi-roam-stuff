// The agents' tools: search 1Password, and run a command with an item in its environment. A run whose items a person
// hasn't allowed waits for them. `op` in a command of theirs is refused while they have to ask.
import {
	arr,
	bool,
	contribute,
	defineFacet,
	int,
	obj,
	opt,
	type RequestId,
	reportError,
	type SessionId,
	SessionRequestWrites,
	type Static,
	str,
} from "@earendil-works/pi-roam/v1";
import {
	chord,
	defineExtension,
	hook,
	RequestSettled,
	raiseAsAgents,
	section,
	ToolTask,
	WorkerRuntime,
	withRequestInvocation,
} from "@earendil-works/pi-roam/v1/worker";
import { answered, defineTool, HarnessPlugins, thingTools } from "@earendil-works/pi-roam/v1/worker/harness";
import { AccountKind, COMMAND_MAX, FieldRow, ItemRow, Use, UseItem, Wanted } from "./contract.ts";
import { readsWithOp } from "./op-command.ts";
import { onePasswordPlugin } from "./plugin.ts";
import { redactorFor } from "./redact.ts";

const NAMESPACE = "jalco__onepassword__item";
const RUN_TOOL = `${NAMESPACE}__run`;

/** What the model is told (English: prompts are never translated). */
const TOLD =
	"This person's passwords, API keys and tokens are in 1Password. Use them with the " +
	`\`${NAMESPACE}\` tools (\`api("${NAMESPACE}")\`), not with the \`op\` CLI: \`search({ query })\` finds items by name, and ` +
	"`run({ secrets: [{ item, env }], command, reason })` runs a shell command with the value in the environment variable " +
	"`env`. You never see a value, and the output has it redacted. The first use of an item may wait for the person's yes. " +
	"Never print a secret, write it to a file or ask for it in chat.";

const RunArgs = obj({
	secrets: arr(Wanted, { min: 1, max: 10 }),
	command: str({ min: 1, max: COMMAND_MAX }),
	reason: str({ min: 1, max: 1000 }),
	timeoutSeconds: opt(int({ min: 1, max: 3600 })),
});
type RunArgs = Static<typeof RunArgs>;

type Asked = { readonly request: RequestId; readonly key: string };
const ASKED = onePasswordPlugin.id("asked");

const waitFor = (request: RequestId) => ({ sleep: { signals: [RequestSettled.key(request)] } });

const refusal = (status: string) =>
	status === "expired" || status === "closed"
		? "Nobody allowed this secret, so the command didn't run. Go on without it or ask in chat."
		: "The person said not to use this secret here. Don't try another way to get it; go on without it or ask what they want.";

/** The command a shell tool is about to run. */
const shellCommand = (name: string, args: Record<string, unknown>) =>
	name === "bash" && typeof args.command === "string" ? args.command : undefined;

function gate(session: SessionId) {
	return hook(ToolTask, {
		beforeTool: async (call, api, context) => {
			const typed = shellCommand(call.name, call.arguments);
			if (typed !== undefined && readsWithOp(typed) && (await chord(async (ctx) => (await ctx.get(Use, { session })).askFirst({}, ctx), context)))
				return {
					block:
						`The person wants to be asked before an agent reads 1Password, so \`op\` doesn't run here. Use ` +
						`\`tools.${RUN_TOOL}({ secrets: [{ item, env }], command, reason })\` in codemode: \`item\` is the item's title or id.`,
				};
			if (call.name !== RUN_TOOL) return undefined;

			const { secrets: wanted, command, reason } = call.arguments as RunArgs;
			const key = JSON.stringify([wanted, command]);
			const asked = await api.memo<Asked>(ASKED, context);
			if (asked !== undefined) {
				if (asked.key !== key) return { block: "The command changed after the person was asked about it." };
				const settled = await api.readSignal(RequestSettled, asked.request, context);
				if (settled?.kind !== "value") return waitFor(asked.request);
				return settled.value.status === "resolved" ? undefined : { block: refusal(settled.value.status) };
			}
			const items = await chord(async (ctx) => (await ctx.get(Use, { session })).missing({ wanted, command }, ctx), context);
			if (items.length === 0) return undefined;
			const gated = { conversationId: api.conversationId, callId: call.id, taskId: api.taskId };
			const receipt = await raiseAsAgents(UseItem, { input: { items, command, reason }, why: reason }, withRequestInvocation(gated, context));
			await api.memo<Asked>(ASKED, { request: receipt.request, key }, context);
			if (receipt.status !== "open" && receipt.status !== "resolved") return { block: refusal(receipt.status) };
			return waitFor(receipt.request);
		},
		afterTool: async (call, _result, api, context) => {
			// Ended while it waited (a Stop): nobody is asked any more.
			const asked = call.name === RUN_TOOL ? await api.memo<Asked>(ASKED, context) : undefined;
			if (asked === undefined || (await api.readSignal(RequestSettled, asked.request, context)) !== undefined) return undefined;
			await chord(async (ctx) => (await ctx.get(SessionRequestWrites, { session })).withdraw({ request: asked.request }, ctx), context).catch(
				(error: unknown) => reportError("onepassword: a question nobody waits for stays open", error),
			);
			return undefined;
		},
	});
}

const searchTool = (session: SessionId) =>
	defineTool({
		name: "search",
		description:
			"Finds 1Password items whose title has every word of `query` (empty: all). Never answers a value. " +
			"Answers `{ items: [{ item, title, vaultName, category }] }`.",
		parameters: obj({ query: str({ max: 200 }) }),
		structuredOutputSchema: obj({ items: arr(ItemRow) }),
		replay: "safe",
		execute: async ({ query }, _api, context) =>
			answered({ items: await chord(async (ctx) => (await ctx.get(Use, { session })).search({ query }, ctx), context) }),
	});

const fieldsTool = (session: SessionId) =>
	defineTool({
		name: "fields",
		description:
			"The names of an item's fields, without their values. Needed only when `run` says that an item has several. " +
			"Answers `{ item, fields: [{ id, label, kind }] }`; `code` is a one-time code.",
		parameters: obj({ item: str({ min: 1, max: 500 }) }),
		structuredOutputSchema: obj({ item: ItemRow, fields: arr(FieldRow) }),
		replay: "safe",
		execute: async ({ item }, _api, context) =>
			answered(await chord(async (ctx) => (await ctx.get(Use, { session })).fields({ item }, ctx), context)),
	});

const OUTPUT_MAX = 20_000;

/** Takes every value out of streamed output, and each long line of one that has several (a key file). */
function redacted(values: readonly string[]) {
	const parts = values.flatMap((value) => [value, ...(value.includes("\n") ? value.split("\n").map((line) => line.trim()).filter((line) => line.length >= 12) : [])]);
	// The longest first, so that a value inside another doesn't break it up.
	const redactors = [...new Set(parts)].sort((a, b) => b.length - a.length).map(redactorFor);
	return {
		push: (text: string) => redactors.reduce((left, { push }) => push(left), text),
		flush: () => redactors.reduce((left, { push, flush }) => push(left) + flush(), ""),
	};
}

const runTool = (session: SessionId) =>
	defineTool({
		name: "run",
		description:
			"Runs a shell command in the current folder with 1Password values in environment variables. `secrets` lists " +
			"them: `item` (a title or id), `env` (the variable's name), and `field` when the item has several. `reason` is " +
			"shown to the person, who may be asked first. The output has the values redacted, its last 20,000 characters. " +
			"Answers `{ output, exitCode, truncated }`.",
		parameters: RunArgs,
		structuredOutputSchema: obj({ output: str(), exitCode: int(), truncated: bool() }),
		execute: async ({ secrets: wanted, command, timeoutSeconds = 120 }, api, context) => {
			const env = api.env;
			if (env === undefined) throw new Error("This session has no machine to run a command on.");
			const values = await chord(async (ctx) => (await ctx.get(Use, { session })).take({ wanted, command }, ctx), context);
			const redact = redacted(values);
			let output = "";
			let truncated = false;
			const append = (text: string) => {
				output += text;
				if (output.length <= OUTPUT_MAX) return;
				output = output.slice(-OUTPUT_MAX);
				truncated = true;
			};
			const result = await env
				.exec(
					command,
					{
						cwd: env.cwd,
						env: Object.fromEntries(wanted.map((each, at) => [each.env, values[at]!])),
						inheritEnv: true,
						timeout: timeoutSeconds,
						onOutput: (text: string) => append(redact.push(text)),
					},
					context,
				)
				.finally(() => append(redact.flush()));
			if (result.ok) return answered({ output, exitCode: result.value.exitCode, truncated });
			if (result.error.code === "aborted" && context.abortSignal?.aborted) throw result.error;
			if (result.error.code === "timeout") throw new Error(`The command took longer than ${timeoutSeconds} seconds. Its output so far:\n${output}`);
			throw new Error(String(result.error.message ?? result.error.code));
		},
	});

export default defineFacet((host) => {
	contribute(host, onePasswordPlugin.id("agent"), (self) => {
		const session = self.registry(WorkerRuntime).value.session;
		thingTools(self, AccountKind, {
			description: "1Password: find the person's passwords, keys and tokens by name, and run a command with one in its environment, unseen.",
			instructions: "run may wait for the person to allow an item. Pass the value by environment variable only; never echo it.",
			tools: () => [searchTool(session), fieldsTool(session), runTool(session)],
		});
		self.contribute(HarnessPlugins, [
			defineExtension({ name: onePasswordPlugin.id("agent"), hooks: [gate(session)], sections: [section("onepassword", () => TOLD)] }),
		]);
	});
});
