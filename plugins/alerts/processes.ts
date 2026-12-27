// The processes of the shell commands an agent runs, from `ps`, on Linux and macOS alike.

/** Lists every process. Its shell has the same parent as the agent's commands, and says which that is. */
export const PROCESSES = 'echo "$$ $PPID"; ps -Ao pid=,ppid=,etime=,time=';

type Process = { readonly pid: string; readonly parent: string; readonly age: number; readonly cpu: number };

/**
 * The commands started in the last `seconds` with everything below them, as one text that changes when a process comes
 * or goes, and the CPU seconds they used. Commands running side by side count together: a busy one hides an idle one.
 */
export function readProcesses(listed: string, seconds: number): { readonly processes: string; readonly cpu: number } {
	const [first = "", ...lines] = listed.trim().split("\n");
	const [self, spawner] = first.split(" ");
	const all = lines.map((line): Process => {
		const [pid = "", parent = "", age = "", cpu = ""] = line.trim().split(/\s+/);
		return { pid, parent, age: secondsOf(age), cpu: secondsOf(cpu) };
	});
	const found = all.filter(({ pid, parent, age }) => parent === spawner && pid !== self && age <= seconds + 2);
	for (const above of found) found.push(...all.filter(({ parent }) => parent === above.pid));
	return { processes: found.map(({ pid }) => pid).sort().join(" "), cpu: found.reduce((sum, { cpu }) => sum + cpu, 0) };
}

/** CPU seconds a command may use in `seconds` and still count as idle: `ps` on Linux counts whole seconds. */
export const cpuAllowed = (seconds: number) => Math.max(1, seconds * 0.02);

/** `ps`'s times: `[[days-]hours:]minutes:seconds`, with hundredths on macOS. */
export function secondsOf(time: string): number {
	const [clock = "", days = "0"] = time.split("-").reverse();
	return clock.split(":").reduce((sum, part) => sum * 60 + Number(part), 0) + Number(days) * 86_400;
}
