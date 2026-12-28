// Notices a shell command that has printed nothing and used almost no CPU for a while: says so once, and stops it when it
// stays that way, so its agent can go on. Only a command given a long time limit gets here; the others are stopped sooner.
import { type Context, reportWarning } from "@earendil-works/pi-roam/v1";
import { conversationKey } from "@earendil-works/pi-roam/v1/harness";
import { type ConversationId, type ExecutionEnv, hook, LiveDoc, type TaskId, ToolTask } from "@earendil-works/pi-roam/v1/worker";
import type { OpenHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { cpuAllowed, PROCESSES, readProcesses, STOP } from "./processes.ts";

/** The environment's is for tests. */
const IDLE_MS = Number(process.env.JALCO_ALERTS_IDLE_MS) || 180_000;
const LOOK_MS = IDLE_MS / 12;
/** A command that waits on a slow server looks idle too: it gets this long. */
const STOP_MS = Number(process.env.JALCO_ALERTS_STOP_MS) || 600_000;

type Watched = {
	readonly conversation: ConversationId;
	readonly command: string;
	readonly startedAt: number;
	/** What it had done when it was last seen doing something. */
	last?: { readonly at: number; readonly output: string; readonly processes: string; readonly cpu: number };
	lookedAt?: number;
	alerted?: true;
	stopped?: true;
};

type Idle = { readonly ms: number; readonly env: ExecutionEnv; readonly pids: readonly string[]; readonly own: boolean };

/** Kept by the session's own process: a reload of the plugin must not lose the commands that run. */
const RUNNING = Symbol.for("jalco.alerts.running");
const kept: typeof globalThis & { [RUNNING]?: Map<TaskId, Watched> } = globalThis;

export class IdleCommands {
	readonly #watched = (kept[RUNNING] ??= new Map());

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
				if (!watched?.alerted && !watched?.stopped) return undefined;
				const message = watched.stopped
					? `This command was stopped: for ${words(STOP_MS)} it printed nothing and used almost no CPU. Find out why it hung and go on; don't run it again unchanged. If it was only waiting, wait in a loop that checks and prints every minute.`
					: `This command was idle for over ${words(IDLE_MS)}: it printed nothing and used almost no CPU. If it hung, find out why before running it again.`;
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
				if (watched.stopped) continue;
				try {
					const idle = await this.#idle(harness, task, watched, context);
					if (idle === undefined) continue;
					if (idle.ms >= STOP_MS && idle.own) {
						watched.stopped = true;
						await idle.env.exec(["sh", "-c", STOP, "sh", ...idle.pids], { timeout: 10 }, context);
					} else if (idle.ms >= IDLE_MS && !watched.alerted) {
						await alert(`Nothing for ${words(IDLE_MS)}: ${watched.command}`, context);
						watched.alerted = true;
					}
				} catch (error) {
					if (context.abortSignal?.aborted) return;
					reportWarning(`alerts: can't tell whether a command is idle: ${String(error)}`, context);
				}
			}
		}
	}

	/** For how long the command has been idle, and its processes; `undefined`: it is at work. */
	async #idle(harness: OpenHarness, task: TaskId, watched: Watched, context: Context): Promise<Idle | undefined> {
		const live = await harness.durable.snapshot(LiveDoc, watched.conversation, context);
		const slot = [...(live?.tools ?? []), ...(live?.nestedTools ?? [])].find(({ taskId }) => taskId === task);
		// Waiting for a person's yes, it isn't running yet.
		if (slot?.status !== "running") return undefined;
		const location = await harness.location(conversationKey(watched.conversation), context);
		const env = location && (await harness.env(location, context));
		if (env === undefined) return undefined;
		let listed = "";
		const ran = await env.exec(PROCESSES, { timeout: 10, onOutput: (text) => void (listed += text) }, context);
		if (!ran.ok) throw ran.error;
		const now = Date.now();
		const { pids, cpu, own } = readProcesses(listed, (now - watched.startedAt) / 1000, watched.command);
		const processes = pids.join(" ");
		const output = `${slot.droppedBytes ?? 0} ${slot.output ?? ""}`;
		const { last, lookedAt = now } = watched;
		watched.lookedAt = now;
		// A machine that slept in between did nothing by no fault of the command.
		const slept = now - lookedAt > LOOK_MS * 4;
		if (last === undefined || slept || processes === "" || output !== last.output || processes !== last.processes || cpu - last.cpu > cpuAllowed((now - last.at) / 1000)) {
			watched.last = { at: now, output, processes, cpu };
			return undefined;
		}
		return { ms: now - last.at, env, pids, own };
	}
}

function words(ms: number): string {
	return ms < 60_000 ? `${ms / 1000} seconds` : `${Math.round(ms / 60_000)} minutes`;
}
