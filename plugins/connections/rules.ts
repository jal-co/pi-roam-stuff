// What agents may do in a service, and the one place that decides it. No model takes part: the same call under the same
// rules gives the same answer, and the answer names the rule that gave it.
import { map, obj, oneOf, type Static, str } from "@earendil-works/pi-roam/v1";

/** `tool`: one of an added service, where nobody but the server says what it does. */
export const ActionKind = oneOf("read", "draft", "write", "send", "delete", "tool");
export type ActionKind = Static<typeof ActionKind>;
/** The kinds Pi can do now. The others are refused whatever a rule says. */
/** `write`: it changes something, or writes to others in a chat. `send`: a mail. */
export const WorkingKind = oneOf("read", "draft", "write", "send");
export type WorkingKind = Static<typeof WorkingKind>;
export const WORKING_KINDS: readonly WorkingKind[] = ["read", "draft", "write", "send"];
export const isWorking = (kind: ActionKind): kind is WorkingKind => (WORKING_KINDS as readonly string[]).includes(kind);

export const Rule = oneOf("allow", "ask", "never");
export type Rule = Static<typeof Rule>;
export const RULES: readonly Rule[] = ["allow", "ask", "never"];
/** The kinds a person sees each time before it happens, and Pi never does twice for one yes. */
export const isSeen = (kind: ActionKind | undefined): boolean => kind === "write" || kind === "send";
/** The rules a kind can have: a person sees every mail and every change before it goes out. */
export const rulesFor = (kind: WorkingKind): readonly Rule[] =>
	isSeen(kind) ? RULES.filter((rule) => rule !== "allow") : RULES;

/** A rule per service and kind of action. What isn't there is refused. */
export const Rules = map(map(Rule));
export type Rules = Static<typeof Rules>;

const START = { read: "allow", draft: "allow", send: "never", delete: "never" } as const;
const CHANGES = { read: "allow", write: "ask", delete: "never" } as const;
export const START_RULES: Rules = {
	gmail: START,
	calendar: CHANGES,
	drive: START,
	docs: CHANGES,
	sheets: CHANGES,
	slides: CHANGES,
	tasks: CHANGES,
	contacts: { read: "allow" },
	// A message goes out to others in the person's name: off until they switch it on.
	chat: { ...CHANGES, write: "never" },
	outlook: START,
	"outlook-calendar": CHANGES,
	onedrive: { read: "allow" },
	entra: { read: "allow" },
};
/** What is switched off when a person shares an account: whatever goes out in their name. */
export const offWhenShared = (service: string, rules: Rules[string]): Rules[string] =>
	Object.fromEntries(
		Object.entries(START_RULES[service] ?? {}).filter(([kind, rule]) => rule === "never" && rules[kind] === "ask"),
	);

/**
 * What decided: Pi itself, the connection's rule, the caller's own narrower one, that there was no rule, that the tool
 * changed, or that a personal account's owner isn't alone in the chat.
 */
export const DecidedBy = oneOf("pi", "connection", "caller", "none", "changed", "others");
export type DecidedBy = Static<typeof DecidedBy>;
export interface Decision {
	readonly rule: Rule;
	readonly by: DecidedBy;
}

/** The strictest rule wins. `caller` can only narrow what the connection allows. */
export function decide(rules: Rules, service: string, kind: ActionKind, caller?: Rules[string]): Decision {
	if (!isWorking(kind)) return { rule: "never", by: "pi" };
	const own = (from: Rules[string] | undefined) => (from && Object.hasOwn(from, kind) ? from[kind] : undefined);
	const connection = own(Object.hasOwn(rules, service) ? rules[service] : undefined);
	if (!connection || !RULES.includes(connection)) return { rule: "never", by: "none" };
	if (!rulesFor(kind).includes(connection)) return { rule: "never", by: "pi" };
	return narrowed({ rule: connection, by: "connection" }, kind, caller);
}

function narrowed(decision: Decision, kind: ActionKind, caller: Rules[string] | undefined): Decision {
	if (!caller) return decision;
	const narrower = Object.hasOwn(caller, kind) ? caller[kind] : undefined;
	if (!narrower || !RULES.includes(narrower)) return { rule: "never", by: "none" };
	return RULES.indexOf(narrower) > RULES.indexOf(decision.rule) ? { rule: narrower, by: "caller" } : decision;
}

/** The rule for one tool of an added service, and which tool that was: a mark of all the server said of it. */
export const ToolRule = obj({ rule: Rule, mark: str() });
export type ToolRule = Static<typeof ToolRule>;
export const ToolRules = map(map(ToolRule));
export type ToolRules = Static<typeof ToolRules>;

/** `send`: it goes out to others, a post for one. `delete`: Pi never does it. */
export const ToolGroup = oneOf("write", "send", "delete");
export type ToolGroup = Static<typeof ToolGroup>;

/** What a rule needs to know of a tool now. */
export interface ToolNow {
	readonly name: string;
	/** Whether the server says it only reads. */
	readonly reads: boolean;
	/** What it does beyond reading, where a pack says so. */
	readonly group?: ToolGroup;
	/** Off until a person switches it on: a change through a connector an agent wrote. */
	readonly off?: boolean;
	readonly mark: string;
}

/**
 * An added service's tool: a person is asked before each call, unless they chose otherwise for this very tool. One that
 * sends, or changes something through a connector an agent wrote, is off until they switch it on. Allow counts only
 * while the server says the tool just reads, and only until anything about the tool changes.
 */
export function decideTool(rules: ToolRules, service: string, tool: ToolNow, caller?: Rules[string]): Decision {
	if (tool.group === "delete") return { rule: "never", by: "pi" };
	const all = Object.hasOwn(rules, service) ? rules[service] : undefined;
	const own = all && Object.hasOwn(all, tool.name) ? all[tool.name] : undefined;
	const rule =
		own === undefined
			? tool.group === "send" || tool.off
				? "never"
				: "ask"
			: RULES.includes(own.rule)
				? own.rule
				: "never";
	const decision: Decision =
		rule === "allow" && !(tool.reads && tool.mark !== "" && own?.mark === tool.mark)
			? { rule: "ask", by: "changed" }
			: { rule, by: "connection" };
	return narrowed(decision, "tool", caller);
}
