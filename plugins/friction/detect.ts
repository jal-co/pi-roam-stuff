// What got in the way, read from a conversation's stored entries: no model, no prompt text and no hook on a call.
import { inputAuthor, saidParts } from "@earendil-works/pi-roam/v1/harness";
import type { EntryRecord } from "@earendil-works/pi-roam/v1/worker";
import { WAITING } from "./contract.ts";
import type { Sighting } from "./own.ts";

const DETAIL_MAX = 300;
const SUBJECT_MAX = 80;
/** A command a person stopped after this long counts as one that hung. */
const LONG_MS = 120_000;

type Content = string | readonly { readonly type: string; readonly text?: string }[];
type Call = { readonly name: string; readonly arguments: Record<string, unknown> };

const textOf = (content: Content) => (typeof content === "string" ? content : content.map((part) => (part.type === "text" ? (part.text ?? "") : "")).join("\n"));
const oneLine = (text: string, max: number) => text.replace(/\s+/g, " ").trim().slice(0, max);

/** Without the values that look like keys: the log outlives the chat's own view of them. */
export const masked = (text: string) =>
	text
		.replace(/\b(bearer|basic)\s+[\w.~+/=-]{8,}/gi, "$1 …")
		.replace(/\b([\w-]*(?:token|secret|password|passwd|api[_-]?key)[\w-]*["']?\s*[=:]\s*["']?)[^\s"'$]{6,}/gi, "$1…")
		.replace(/\b(?:sk|pk|gh[pousr]|xox[abpr]|github_pat|lin_api)[-_][\w-]{12,}/g, "…");

/** What a script does around the program it is about. */
const AROUND = /^(cd|export|set|source|\.|#.*|for|while|until|if|do|then|fi|done|mkdir|ls|cat|echo|printf|sleep|true|rm|cp|mv)$/;

/** The program a command is about, past the folders and variables set for it. */
export function programOf(command: string): string {
	for (const step of command.split(/&&|\|\||[;\n]/)) {
		const words = step.trim().split(/\s+/).filter((word) => !/^\$?\w+=/.test(word));
		const [program, next] = words[0] === "timeout" ? words.slice(2) : words;
		if (program === undefined || program === "" || AROUND.test(program)) continue;
		const name = program.split("/").at(-1)!;
		return /^(npm|pnpm|yarn|npx|bun|git|docker|gh|mise|roam-check)$/.test(name) && next !== undefined && /^[a-z]/.test(next) ? `${name} ${next}` : name;
	}
	return "";
}

type Found = Pick<Sighting, "kind" | "subject" | "detail">;

/** What a failed call ran into; `undefined` for a failure that is part of the work, such as a red test. */
function causeOf(text: string, call: Call | undefined, tool: string, lasted: number): Found | undefined {
	const command = typeof call?.arguments.command === "string" ? call.arguments.command : "";
	const found = (kind: Found["kind"], subject: string, detail: string): Found => ({ kind, subject: oneLine(subject, SUBJECT_MAX), detail: oneLine(masked(detail), DETAIL_MAX) });
	const blocked = /Tool call blocked: ((?:\[[^\]]*\]|[^:,.\n[])+)([^\n]*)/.exec(text);
	if (blocked !== null) return found("blocked", blocked[1]!.replace(/ found .*$/, ""), `${blocked[1]}${blocked[2]}`);
	if (/Command timed out after|This command was (?:stopped|idle)|is the limit for a command/.test(text) || (/was aborted/.test(text) && lasted >= LONG_MS))
		return found("hung", /\bsleep\s/.test(command) ? WAITING : command === "" ? tool : "command", command);
	const missing = /(?:^|[\s:])([\w.+-]+): (?:command )?not found\b/m.exec(text);
	if (missing !== null && command !== "") return found("missing-command", missing[1]!, command);
	const unknown = /tools\.(\w+) does not exist|Tool (\S+) is not available/.exec(text);
	if (unknown !== null) return found("missing-tool", unknown[1] ?? unknown[2]!, "");
	const invalid = /Validation failed for tool "([^"]+)":\s*([^\n]*)/.exec(text);
	if (invalid !== null) return found("wrong-arguments", invalid[1]!, invalid[2]!);
	const file = /ENOENT[^'\n]*'([^'\n]+)'/.exec(text);
	if (file !== null) return found("missing-file", file[1]!.split("/").slice(-2).join("/"), file[1]!);
	return undefined;
}

/** What failed in `entries` (the oldest first), from entry `from` on; those before it only say what came before. */
export function failuresIn(entries: readonly EntryRecord[], from: number): Sighting[] {
	const calls = new Map<string, Call>();
	const failed = new Map<string, number>();
	const seen: Sighting[] = [];
	for (const entry of entries)
		for (const message of entry.model ?? []) {
			if (message.role === "assistant") {
				for (const part of message.content) if (part.type === "toolCall") calls.set(part.id, part);
			} else if (message.role === "toolResult" && message.isError) {
				const call = calls.get(message.toolCallId);
				const text = textOf(message.content);
				let cause = causeOf(text, call, message.toolName, message.durationMs ?? 0);
				if (cause === undefined && call !== undefined && !/was aborted|was interrupted/.test(text)) {
					const same = JSON.stringify([call.name, call.arguments]);
					const times = (failed.get(same) ?? 0) + 1;
					failed.set(same, times);
					const command = typeof call.arguments.command === "string" ? call.arguments.command : "";
					if (times > 1) cause = { kind: "same-failure", subject: oneLine(programOf(command) || call.name, SUBJECT_MAX), detail: oneLine(masked(command), DETAIL_MAX) };
				}
				if (cause !== undefined && entry.id >= from) seen.push({ ...cause, entry: entry.id, at: message.timestamp });
			}
		}
	return seen;
}

/** What a person wrote, and the end of what the agent had said before it. */
export type Said = { readonly entry: number; readonly at: number; readonly before: string; readonly text: string };

const BEFORE_MAX = 1_200;
const TEXT_MAX = 1_500;

/** What people wrote in answer to the agent, from entry `from` on. */
export function saidIn(entries: readonly EntryRecord[], from: number): Said[] {
	const said: Said[] = [];
	let before = "";
	for (const entry of entries) {
		const person = inputAuthor(entry)?.kind === "person";
		for (const message of entry.model ?? []) {
			if (message.role === "assistant") {
				const text = textOf(message.content).trim();
				if (text !== "") before = text;
			} else if (message.role === "user" && person && entry.id >= from && before !== "") {
				const parts = typeof message.content === "string" ? [{ type: "text" as const, text: message.content }] : message.content;
				const text = textOf(saidParts(parts, entry)).trim();
				if (text !== "") said.push({ entry: entry.id, at: message.timestamp, before: before.slice(-BEFORE_MAX), text: text.slice(0, TEXT_MAX) });
			}
		}
	}
	return said;
}
