// Where a session stands, as the mark at the end of its row: a dot by colour, its word for a pointer that rests on it, a
// screen reader and the row's card.
import type { SelectionRow } from "@earendil-works/pi-roam/v1";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { markOf } from "@earendil-works/pi-roam/v1/web/sessions";
import { WorkingMark } from "@earendil-works/pi-roam/v1/web/transcript";
import { cn } from "./kit/kit.js";
import { messages } from "./messages.ts";
import type { Reported } from "./shown-elsewhere.ts";

const DOTS = {
	needsYou: "bg-(--semantic-color-text-warning)",
	failed: "bg-(--semantic-color-text-negative)",
	stuck: "bg-(--semantic-color-text-negative)",
	ready: "bg-(--semantic-color-text-positive)",
	done: "bg-(--semantic-color-text-information)",
} as const;

export type State = keyof typeof DOTS | "working" | "idle";

/** What you are asked first, then what runs, then what the task reported, then whether you have read its answer. */
export function stateOf(row: SelectionRow, asks: boolean, reported: Reported | undefined): State {
	if (asks) return "needsYou";
	const mark = markOf(row);
	if (mark === "failed" || mark === "working") return mark;
	return reported ?? (mark === "unread" ? "done" : "idle");
}

export function StateMark({ state, title }: { readonly state: Exclude<State, "idle">; readonly title?: string | undefined }) {
	const { t } = useMessages(messages);
	return (
		<span
			aria-label={t(state)}
			className="grid size-4 shrink-0 place-items-center"
			data-threads-state={state}
			role="img"
			title={title ?? t(state)}
		>
			{state === "working" ? <WorkingMark working /> : <span className={cn("size-2 rounded-full", DOTS[state])} />}
		</span>
	);
}
