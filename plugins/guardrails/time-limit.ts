// A time limit for every shell command an agent runs without one, so a hung test can't hold a chat. Waiting for a yes
// doesn't count: the limit starts with the command. It stands apart from the gate, so no setting or broken rules file
// turns it off.

import { defineExtension, hook, ToolTask } from "@earendil-works/pi-roam/v1/worker";
import { guardrailsPlugin } from "./plugin.ts";

const SHELLS = ["bash", "powershell"];
/** Read at each call; the environment's is for tests. */
const limit = () => Number(process.env.GUARDRAILS_TIME_LIMIT) || 120;

export const timeLimit = defineExtension({
	name: guardrailsPlugin.id("time-limit"),
	hooks: [
		hook(ToolTask, {
			beforeTool: async (call) => {
				if (!SHELLS.includes(call.name) || call.arguments.timeout !== undefined) return undefined;
				return { arguments: { ...call.arguments, timeout: limit() } };
			},
			afterTool: async (call, result) => {
				if (!SHELLS.includes(call.name) || !result.isError) return undefined;
				const stopped = `Command timed out after ${limit()} seconds`;
				if (!result.diagnostics?.some(({ message }) => message.startsWith(stopped))) return undefined;
				const message = `${limit()} seconds is the limit for a command that sets none. Find out why it hung before running it again. If it really needs longer, pass \`timeout\` in seconds, and give a long wait to a subagent.`;
				return { ...result, diagnostics: [...result.diagnostics, { severity: "info", code: "time_limit", message }] };
			},
		}),
	],
});
