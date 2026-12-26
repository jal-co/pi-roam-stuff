import type { ConversationInfo } from "@earendil-works/pi-roam/v1/sessions";

export function greeting(name: string | undefined, hour: number): string {
	const hello = hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 18 ? "Good afternoon" : "Good evening";
	const first = name?.trim().split(/\s+/)[0];
	return first ? `${hello}, ${first}` : hello;
}

export function summary(waiting: number, working: number): string {
	const waits =
		waiting === 0
			? "Nothing waits for you."
			: waiting === 1
				? "One thing waits for you."
				: `${waiting} things wait for you.`;
	const works =
		working === 0
			? "No session is working."
			: working === 1
				? "One session is working."
				: `${working} sessions are working.`;
	return `${waits} ${works}`;
}

/** What a working conversation does now. */
export function doing(run: ConversationInfo["run"] | undefined): string {
	const step = run?.kind === "busy" ? run.work?.step : undefined;
	if (step?.kind === "thinking") return "Thinking";
	if (step?.kind === "compacting") return "Summarizing the chat";
	const [tool] = step?.kind === "tools" ? step.names : [];
	if (tool === undefined) return "Working";
	return tool === "codemode" ? "Running a script" : `Running ${tool}`;
}
