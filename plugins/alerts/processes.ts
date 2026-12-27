// The processes of the shell commands an agent runs, from `ps`, on Linux and macOS alike.

/** Lists every process. Its shell has the same parent as the agent's commands, and says which that is. */
export const PROCESSES = 'echo "$$ $PPID"; ps -Ao pid=,ppid=,etime=,time=,args=';

type Process = { readonly pid: string; readonly parent: string; readonly age: number; readonly cpu: number; readonly args: string };

export type Running = {
	readonly pids: readonly string[];
	/** The CPU seconds they used. */
	readonly cpu: number;
	/** Whether they are the command's alone. */
	readonly own: boolean;
};

/**
 * The processes of `command`, started in the last `seconds`. When it can't be told from others running beside it, they
 * count together: a busy one hides an idle one then, and none may be stopped.
 */
export function readProcesses(listed: string, seconds: number, command: string): Running {
	const [first = "", ...lines] = listed.trim().split("\n");
	const [self, spawner] = first.split(" ");
	// A command's own line breaks may come as lines of their own, which say no process.
	const all = lines.flatMap((line): Process[] => {
		const [, pid, parent, age, cpu, args = ""] = line.match(/^\s*(\d+)\s+(\d+)\s+([\d:-]+)\s+([\d:.-]+)\s?(.*)$/) ?? [];
		if (pid === undefined || parent === undefined || age === undefined || cpu === undefined) return [];
		return [{ pid, parent, age: secondsOf(age), cpu: secondsOf(cpu), args: args.trim() }];
	});
	const beside = all.filter(({ pid, parent, age }) => parent === spawner && pid !== self && age <= seconds + 2);
	const start = command.trim().split("\n")[0]!.slice(0, 80);
	// The shell may have become a command that is a single program.
	const named = beside.filter(({ args }) => args === start || args.includes(` -c ${start}`));
	const found = named.length === 1 ? named : [...beside];
	const own = found.length === 1;
	for (const { pid } of found) found.push(...all.filter(({ parent }) => parent === pid));
	return { pids: found.map(({ pid }) => pid).sort(), cpu: found.reduce((sum, { cpu }) => sum + cpu, 0), own };
}

/** Stops the processes given to it as arguments, by force after 3 seconds. */
export const STOP = 'kill -TERM "$@" 2>/dev/null; sleep 3; kill -KILL "$@" 2>/dev/null; true';

/** CPU seconds a command may use in `seconds` and still count as idle: `ps` on Linux counts whole seconds. */
export const cpuAllowed = (seconds: number) => Math.max(1, seconds * 0.02);

/** `ps`'s times: `[[days-]hours:]minutes:seconds`, with hundredths on macOS. */
export function secondsOf(time: string): number {
	const [clock = "", days = "0"] = time.split("-").reverse();
	return clock.split(":").reduce((sum, part) => sum * 60 + Number(part), 0) + Number(days) * 86_400;
}
