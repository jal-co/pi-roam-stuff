// Notices a shell command that has printed nothing and used almost no CPU for a while, and says so once. It never stops
// one: a command waiting on a slow server looks the same. Only a command given a long time limit gets here; the others
// are stopped sooner.
import { type Context, reportWarning } from "@earendil-works/pi-roam/v1";
import { conversationKey } from "@earendil-works/pi-roam/v1/harness";
import { type ConversationId, hook, LiveDoc, type TaskId, ToolTask } from "@earendil-works/pi-roam/v1/worker";
import type { OpenHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { cpuAllowed, PROCESSES, readProcesses } from "./processes.ts";

/** The environment's is for tests. */
const IDLE_MS = Number(process.env.JALCO_ALERTS_IDLE_MS) || 180_000;
const LOOK_MS = IDLE_MS / 12;

type Watched = {
	readonly conversation: ConversationId;
	readonly command: string;
	readonly startedAt: number;
	/** What it had done when it was last seen doing something. */
	last?: { readonly at: number; readonly output: string; readonly processes: string; readonly cpu: number };
	alerted?: true;
};

export class IdleCommands {
	readonly #watched = new Map<TaskId, Watched>();

	readonly hooks = [
		hook(ToolTask, {
			beforeTool: async (call, api) => {
				const { command, timeout } = call.arguments;
				if (call.name !== "bash" || typeof command !== "string") return undefined;
				if (typeof timeout === "number" && timeout * 1000 <= IDLE_MS) return undefined;
				this.#watched.set(api.taskId, { conversation: api.conversationId, command, startedAt: Date.now() });
				return undefined;
			},
			afterTool: async (_call, result, api) => {
				const watched = this.#watched.get(api.taskId);
				this.#watched.delete(api.taskId);
				if (!watched?.alerted) return undefined;
				const message = `This command was idle for over ${words(IDLE_MS)}: it printed nothing and used almost no CPU. The person was alerted. If it hung, find out why before running it again.`;
				return { ...result, diagnostics: [...(result.diagnostics ?? []), { severity: "info", code: "idle", message }] };
			},
		}),
	];

	/** Looks at the running commands until `context` ends; `alert` hears of each idle one once. */
	async watch(open: () => OpenHarness | undefined, alert: (text: string, context: Context) => Promise<void>, context: Context): Promise<void> {
		while (!context.abortSignal?.aborted) {
			await new Promise((resolve) => setTimeout(resolve, LOOK_MS));
			const harness = open();
			if (harness === undefined) continue;
			for (const [task, watched] of this.#watched) {
				if (watched.alerted) continue;
				try {
					if (!(await this.#idle(harness, task, watched, context))) continue;
					await alert(`Nothing for ${words(IDLE_MS)}: ${watched.command}`, context);
					watched.alerted = true;
				} catch (error) {
					if (context.abortSignal?.aborted) return;
					reportWarning(`alerts: can't tell whether a command is idle: ${String(error)}`, context);
				}
			}
		}
	}

	async #idle(harness: OpenHarness, task: TaskId, watched: Watched, context: Context): Promise<boolean> {
		const live = await harness.durable.snapshot(LiveDoc, watched.conversation, context);
		const slot = [...(live?.tools ?? []), ...(live?.nestedTools ?? [])].find(({ taskId }) => taskId === task);
		// Waiting for a person's yes, it isn't running yet.
		if (slot?.status !== "running") return false;
		const location = await harness.location(conversationKey(watched.conversation), context);
		const env = location && (await harness.env(location, context));
		if (env === undefined) return false;
		let listed = "";
		const ran = await env.exec(PROCESSES, { timeout: 10, onOutput: (text) => void (listed += text) }, context);
		if (!ran.ok) throw ran.error;
		const now = Date.now();
		const { processes, cpu } = readProcesses(listed, (now - watched.startedAt) / 1000);
		const output = `${slot.droppedBytes ?? 0} ${slot.output ?? ""}`;
		const { last } = watched;
		if (last === undefined || processes === "" || output !== last.output || processes !== last.processes || cpu - last.cpu > cpuAllowed((now - last.at) / 1000)) {
			watched.last = { at: now, output, processes, cpu };
			return false;
		}
		return now - last.at >= IDLE_MS;
	}
}

function words(ms: number): string {
	return ms < 60_000 ? `${ms / 1000} seconds` : `${Math.round(ms / 60_000)} minutes`;
}
